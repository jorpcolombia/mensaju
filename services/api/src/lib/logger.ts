import { pino } from "pino";

/**
 * The one logger of the server: structured JSON lines, one per event, that Railway keeps. Requests
 * log through it too (pino-http in app.ts), each with its own child as `req.log`. Pass the error as
 * `err` and the facts as fields, never pasted into the message: `logger.error({ err, job }, "…")`.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: ["req.headers.authorization", "req.headers.cookie"],
});
