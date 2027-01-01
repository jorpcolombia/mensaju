import type { Server } from "node:http";
import type { Request, Response } from "express";
import { disconnectDb, pingDb } from "@messages/db";
import { redis } from "./redis.js";
import { logger } from "./logger.js";

const HEALTH_TIMEOUT_MS = 3000;

function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer in ${ms} ms`)), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/** Whether what every request depends on answers. */
export async function isHealthy(): Promise<boolean> {
  try {
    await within(HEALTH_TIMEOUT_MS, Promise.all([pingDb(), redis.ping()]));
    return true;
  } catch (err) {
    logger.error({ err }, "health check failed");
    return false;
  }
}

/**
 * `GET /health` and `GET /api/health`: 200 only while MongoDB and Redis answer, 503 otherwise. Both
 * are this one, so a monitor pointed at either sees the truth.
 */
export async function healthCheck(_req: Request, res: Response): Promise<void> {
  const ok = await isHealthy();
  res.status(ok ? 200 : 503).json({ ok });
}

/** Answers the requests at hand, finishes the jobs at hand and lets go of the databases, in that order. */
export async function shutDown(server: Server, stopWorker: () => Promise<void>): Promise<void> {
  const closed = new Promise<void>((resolve) => server.close(() => resolve()));
  // Browsers keep connections open with nothing on them.
  server.closeIdleConnections();
  await Promise.all([closed, stopWorker()]);
  await disconnectDb();
  redis.disconnect();
}
