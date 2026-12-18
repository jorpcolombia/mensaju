import express from "express";
import nextImport from "next";
import { fileURLToPath } from "node:url";
import { connectDb } from "@messages/db";
import { createApp } from "./app.js";
import { env, missingInProduction } from "./env.js";
import { captureError, flushErrors, initErrorTracking } from "./lib/errorTracking.js";
import { jobHandlers } from "./lib/jobHandlers.js";
import { logger } from "./lib/logger.js";
import { startWorker } from "./lib/jobs.js";
import { healthCheck, shutDown } from "./lib/lifecycle.js";
import { setPushTransport } from "./lib/push.js";
import { createPushTransport } from "./lib/pushTransports.js";

// next ships CJS typings; under NodeNext the default import is the module namespace.
const next = nextImport as unknown as typeof nextImport.default;

const dev = process.env.NODE_ENV !== "production";
// The Next.js app (org console, customer app at /c, admin panel at /admin) lives in
// apps/web and is served by this same process, so one service deploys everything.
const webDir = fileURLToPath(new URL("../../../apps/web", import.meta.url));

/** Less than Railway waits before it kills the process (`drainingSeconds` in railway.json). */
const SHUTDOWN_TIMEOUT_MS = 25_000;

/** Logs (and tracks) what nobody caught, waits a little for it to be sent, and exits when told to. */
function onUncaught(kind: "unhandledRejection" | "uncaughtException", exit: boolean) {
  return (err: unknown) => {
    logger.fatal({ err }, kind);
    captureError(err, { kind });
    // An exception leaves the process in an unknown state; a rejection nobody awaited does not.
    if (exit) void flushErrors().finally(() => process.exit(1));
  };
}

async function main() {
  // Before anything else: a production server missing what it needs fails now, saying what.
  const missing = missingInProduction();
  if (missing.length) {
    logger.fatal({ missing }, `Missing required environment variables: ${missing.join(", ")}`);
    process.exit(1);
  }
  initErrorTracking();
  process.on("unhandledRejection", onUncaught("unhandledRejection", false));
  process.on("uncaughtException", onUncaught("uncaughtException", true));

  await connectDb(env.mongoUri, env.mongoDbName);

  setPushTransport(createPushTransport());

  const web = next({ dev, dir: webDir });
  const handleWeb = web.getRequestHandler();
  await web.prepare();

  const server = express();
  server.get("/health", healthCheck);
  // REST API under /api (also used by the mobile apps); everything else is the web app.
  server.use("/api", createApp());
  server.all("*", (req, res) => handleWeb(req, res));

  const listening = server.listen(env.port, () => {
    logger.info({ port: env.port }, "Server (web + API) listening");
  });
  const stopWorker = startWorker(jobHandlers);

  // A deploy replaces this process: it gets this signal once the new one is receiving the requests.
  const onSignal = (signal: string) => {
    logger.info({ signal }, "Finishing what is at hand");
    setTimeout(() => {
      logger.error("Shutdown took too long");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();
    shutDown(listening, stopWorker).then(
      () => flushErrors().finally(() => process.exit(0)),
      (err: unknown) => {
        logger.error({ err }, "Shutdown failed");
        captureError(err, { kind: "shutdown" });
        void flushErrors().finally(() => process.exit(1));
      },
    );
  };
  process.once("SIGTERM", onSignal);
  process.once("SIGINT", onSignal);
}

main().catch((err: unknown) => {
  logger.fatal({ err }, "Failed to start server");
  captureError(err, { kind: "startup" });
  void flushErrors().finally(() => process.exit(1));
});
