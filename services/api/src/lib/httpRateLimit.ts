import type { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redis } from "./redis.js";

function redisStore(prefix: string) {
  return new RedisStore({
    prefix,
    sendCommand: (...args: string[]) => redis.call(args[0], ...args.slice(1)) as Promise<any>,
  });
}

/**
 * Who a request counts against. Behind Railway's proxy the connection's address is the proxy's,
 * the same for everyone; the real one comes in X-Real-IP, which anywhere else anyone could forge.
 */
export function clientKey(req: Pick<Request, "ip" | "headers">): string {
  const realIp = process.env.RAILWAY_ENVIRONMENT_NAME ? req.headers["x-real-ip"] : undefined;
  return ipKeyGenerator((typeof realIp === "string" && realIp) || req.ip || "unknown");
}

/** Per-IP limiter for unauthenticated auth endpoints (OTP request/verify, OAuth callback) — these are prime brute-force/spam targets. */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: clientKey,
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore("ratelimit:auth:"),
});

/** Sticker pictures: a panel asks for dozens at once, and each device keeps them afterwards. */
export const imageRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  keyGenerator: clientKey,
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore("ratelimit:image:"),
});

/** Looser per-IP limiter for the rest of the API, as a baseline abuse guard. An office shares one IP, and each chat message takes a few requests. */
export const generalRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  keyGenerator: clientKey,
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore("ratelimit:general:"),
});
