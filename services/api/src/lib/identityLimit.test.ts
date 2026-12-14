import express from "express";
import { MemoryStore } from "express-rate-limit";
import request from "supertest";
import { expect, it, vi } from "vitest";

vi.mock("./redis.js", () => ({ redis: {} }));
vi.mock("rate-limit-redis", () => ({ RedisStore: MemoryStore }));
const { generalRateLimit, limitIdentity } = await import("./httpRateLimit.js");

it("counts those who identify themselves apart, and only the rest by address", async () => {
  const app = express();
  app.use(generalRateLimit);
  app.get("/", (req, res, next) => {
    const who = req.query.as as string | undefined;
    if (who) limitIdentity(who, req, res, next);
    else next();
  });
  app.get("/", (_req, res) => void res.json({}));
  const remaining = async (as?: string) => {
    const res = await request(app).get("/").query(as ? { as } : {});
    return Number(res.headers["ratelimit-remaining"]);
  };

  expect(await remaining("user:a")).toBe(599);
  expect(await remaining("user:a")).toBe(598);
  expect(await remaining("user:b")).toBe(599);
  // All from the same address: theirs were given back.
  expect(await remaining()).toBe(599);
  expect(await remaining()).toBe(598);
});
