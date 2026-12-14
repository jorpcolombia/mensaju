import express from "express";
import request from "supertest";
import { expect, it, vi } from "vitest";

vi.mock("./redis.js", () => ({ redis: {} }));
vi.mock("rate-limit-redis", async () => {
  const { MemoryStore } = await import("express-rate-limit");
  return { RedisStore: class extends MemoryStore {} };
});
const { mcpFailedAuthRateLimit, mcpRateLimit } = await import("./httpRateLimit.js");

// All from the same address, like the users of a hosted client.
const app = express().use(
  mcpFailedAuthRateLimit,
  (req, res, next) => {
    const id = req.headers.authorization;
    if (!id) return res.sendStatus(401);
    req.apiToken = { _id: id } as never;
    next();
  },
  mcpRateLimit,
  (_req, res) => res.sendStatus(200),
);
const status = async (token?: string) =>
  (await request(app).get("/").set(token ? { Authorization: token } : {})).status;

it("counts each API token apart, and failed sign-ins by address", async () => {
  for (let i = 0; i < 300; i++) expect(await status("a")).toBe(200);
  expect(await status("a")).toBe(429);
  expect(await status("b")).toBe(200);

  for (let i = 0; i < 300; i++) expect(await status()).toBe(401);
  expect(await status()).toBe(429);
});
