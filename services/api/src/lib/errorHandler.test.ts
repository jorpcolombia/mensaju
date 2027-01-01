import { describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import type { NextFunction, Request, Response } from "express";
import { errorHandler } from "./errorHandler.js";
import { HttpError } from "./httpError.js";

function answer(err: unknown) {
  const res = { headersSent: false, status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  errorHandler(err, {} as Request, res as unknown as Response, (() => {}) as NextFunction);
  return { status: res.status.mock.calls[0]?.[0], body: res.json.mock.calls[0]?.[0] };
}

describe("errorHandler", () => {
  it("answers 404 not_found to an id Mongoose can't cast", () => {
    const err = new mongoose.Error.CastError("ObjectId", "not-an-id", "_id");
    expect(answer(err)).toEqual({ status: 404, body: { error: "not_found" } });
  });

  it("keeps the code of an HttpError", () => {
    expect(answer(new HttpError(403, "forbidden"))).toEqual({ status: 403, body: { error: "forbidden" } });
  });
});
