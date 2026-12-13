import { afterEach, expect, it, vi } from "vitest";

vi.mock("./redis.js", () => ({ redis: { call: async () => "sha" } }));
const { clientKey } = await import("./httpRateLimit.js");

afterEach(() => vi.unstubAllEnvs());

const req = { ip: "10.0.0.1", headers: { "x-real-ip": "203.0.113.7" } };

it("tells clients apart behind Railway's proxy, and ignores the header elsewhere", () => {
  vi.stubEnv("RAILWAY_ENVIRONMENT_NAME", "production");
  expect(clientKey(req)).toBe("203.0.113.7");
  expect(clientKey({ ...req, headers: {} })).toBe("10.0.0.1");
  vi.stubEnv("RAILWAY_ENVIRONMENT_NAME", "");
  expect(clientKey(req)).toBe("10.0.0.1");
});
