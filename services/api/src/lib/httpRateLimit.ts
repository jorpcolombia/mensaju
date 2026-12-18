import type { NextFunction, Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redis } from "./redis.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Who the request was counted against, once their credentials were verified. */
      rateLimitedAs?: string;
    }
  }
}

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
  return ipKeyGenerator(clientIp(req) ?? "unknown");
}

/** The address the request came from: see `clientKey`. */
export function clientIp(req: Pick<Request, "ip" | "headers">): string | undefined {
  const realIp = process.env.RAILWAY_ENVIRONMENT_NAME ? req.headers["x-real-ip"] : undefined;
  return (typeof realIp === "string" && realIp) || req.ip || undefined;
}

/** Per-IP limiter for unauthenticated auth endpoints (OTP request/verify, QR and WhatsApp sign-in) — these are prime brute-force/spam targets. */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: clientKey,
  standardHeaders: true,
  legacyHeaders: false,
  // These take no code or password to guess, and people on one network share an address.
  // A page asks for the status every few seconds, with an id that is too long to guess.
  skip: (req) => ["/methods", "/whatsapp/status"].includes(req.path) || (req.path === "/clerk" && !req.body?.code),
  store: redisStore("ratelimit:auth:"),
});

/** The pricing page's form is open to anyone, and each request sends an email. */
export const salesContactRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: clientKey,
  // A form with a mistake in it sends nothing.
  skipFailedRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore("ratelimit:sales:"),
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

/**
 * MCP: hosted clients such as claude.ai call from the same few addresses for everyone, so each API
 * token has its own count. The address only counts for requests without a valid token.
 */
export const mcpRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  keyGenerator: (req) => String(req.apiToken?._id),
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore("ratelimit:mcp:"),
});

export const mcpFailedAuthRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  keyGenerator: clientKey,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 401,
  standardHeaders: false,
  legacyHeaders: false,
  store: redisStore("ratelimit:mcp-auth:"),
});

/**
 * Per-IP limiter for requests that never prove who makes them. Those that do are given back here
 * and count against that person or token instead (`limitIdentity`), since an office, a mobile
 * network or a hosted integration puts many of them behind one IP.
 */
export const generalRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  keyGenerator: clientKey,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req) => Boolean(req.rateLimitedAs),
  store: redisStore("ratelimit:general:"),
});

const identityRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  keyGenerator: (req) => req.rateLimitedAs!,
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore("ratelimit:identity:"),
});

/** Counts the request against whoever makes it. Only for an identity already verified: anyone can claim another's. */
export function limitIdentity(identity: string, req: Request, res: Response, next: NextFunction): void {
  req.rateLimitedAs = identity;
  void identityRateLimit(req, res, next);
}
