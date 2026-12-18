import { afterEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  flush: vi.fn(async () => true),
  withScope: vi.fn((work: (scope: { setExtra: (k: string, v: unknown) => void }) => void) =>
    work({ setExtra: (k, v) => sentry.extras.push([k, v]) }),
  ),
  extras: [] as [string, unknown][],
}));
vi.mock("@sentry/node", () => sentry);
const env = vi.hoisted(() => ({ sentryDsn: undefined as string | undefined, railwayEnvironment: "production" }));
vi.mock("../env.js", () => ({ env }));

afterEach(() => vi.resetModules());

describe("error tracking", () => {
  it("does nothing without SENTRY_DSN", async () => {
    const { initErrorTracking, captureError, flushErrors } = await import("./errorTracking.js");
    initErrorTracking();
    captureError(new Error("x"));
    await flushErrors();
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
    expect(sentry.flush).not.toHaveBeenCalled();
  });

  it("sends errors with their context once SENTRY_DSN is set", async () => {
    env.sentryDsn = "https://key@sentry.example/1";
    const { initErrorTracking, captureError } = await import("./errorTracking.js");
    initErrorTracking();
    const err = new Error("boom");
    captureError(err, { job: "push", jobId: "7" });
    expect(sentry.init).toHaveBeenCalledWith(expect.objectContaining({ dsn: env.sentryDsn, environment: "production" }));
    expect(sentry.captureException).toHaveBeenCalledWith(err);
    expect(sentry.extras).toEqual([
      ["job", "push"],
      ["jobId", "7"],
    ]);
  });
});
