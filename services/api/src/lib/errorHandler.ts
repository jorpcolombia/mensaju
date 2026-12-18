import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { captureError } from "./errorTracking.js";
import { HttpError } from "./httpError.js";
import { logger } from "./logger.js";

/** Centralized error handler — must be registered last, after all routes. */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;

  if (err instanceof ZodError) {
    return res.status(400).json({ error: "invalid_request", issues: err.issues });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({ ...err.details, error: err.code });
  }

  // An id that can't be one (`Message.findById("x")`): nothing has it.
  if (err instanceof mongoose.Error.CastError) {
    return res.status(404).json({ error: "not_found" });
  }

  // Thrown by the body parsers.
  const type = (err as { type?: string }).type;
  if (type === "entity.too.large") {
    return res.status(413).json({ error: "payload_too_large" });
  }
  // A body that isn't JSON is the caller's mistake, not ours.
  if (type === "entity.parse.failed") {
    return res.status(400).json({ error: "invalid_json" });
  }

  (req.log ?? logger).error({ err }, "unhandled error");
  captureError(err, { method: req.method, path: req.originalUrl?.split("?")[0] });
  res.status(500).json({ error: "internal_error" });
}
