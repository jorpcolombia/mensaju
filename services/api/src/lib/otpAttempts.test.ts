import { beforeEach, describe, expect, it, vi } from "vitest";

const state = new Map<string, number>();

vi.mock("./redis.js", () => ({
  redis: {
    eval: vi.fn(async (_s: string, _n: number, key: string) => {
      const next = (state.get(key) ?? 0) + 1;
      state.set(key, next);
      return next;
    }),
    get: vi.fn(async (key: string) => (state.has(key) ? String(state.get(key)) : null)),
    del: vi.fn(async (key: string) => state.delete(key)),
  },
}));

const { takeOtpAttempt, clearOtpAttempts } = await import("./otpAttempts.js");

const attempts = (phone: string, count: number) =>
  Promise.all(Array.from({ length: count }, () => takeOtpAttempt(phone)));

describe("otp attempt lockout", () => {
  beforeEach(() => state.clear());

  it("allows five attempts, also when they come at once", async () => {
    expect((await attempts("+15550001", 20)).filter(Boolean)).toHaveLength(5);
    expect(await takeOtpAttempt("+15550001")).toBe(false);
  });

  it("is per phone number and can be cleared", async () => {
    await attempts("+15550001", 6);
    expect(await takeOtpAttempt("+15550002")).toBe(true);
    await clearOtpAttempts("+15550001");
    expect(await takeOtpAttempt("+15550001")).toBe(true);
  });
});
