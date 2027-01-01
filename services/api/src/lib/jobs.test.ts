import { describe, expect, it, vi } from "vitest";

const bull = vi.hoisted(() => ({
  addBulk: vi.fn(async () => []),
  listeners: new Map<string, (...args: unknown[]) => void>(),
}));
vi.mock("bullmq", () => ({
  Queue: class {
    addBulk = bull.addBulk;
  },
  Worker: class {
    on(event: string, listener: (...args: unknown[]) => void) {
      bull.listeners.set(event, listener);
    }
    close = async () => {};
  },
}));
vi.mock("./redis.js", () => ({ redis: { duplicate: () => ({ disconnect: () => {} }) } }));
const logged = vi.hoisted(() => ({ error: vi.fn(), warn: vi.fn() }));
vi.mock("./logger.js", () => ({ logger: logged }));
const captured = vi.hoisted(() => vi.fn());
vi.mock("./errorTracking.js", () => ({ captureError: captured }));

const { enqueue, enqueueOrThrow, startWorker } = await import("./jobs.js");
const job = { name: "push" as const, data: { deviceId: "d", payload: { title: "t", body: "b" } } };

describe("queueing", () => {
  it("throws from enqueueOrThrow when Redis refuses, and only logs from enqueue", async () => {
    bull.addBulk.mockRejectedValue(new Error("redis down"));
    await expect(enqueueOrThrow(job)).rejects.toThrow("redis down");
    await expect(enqueue(job)).resolves.toBeUndefined();
    expect(logged.error).toHaveBeenCalledWith(expect.objectContaining({ jobs: ["push"] }), "jobs could not be queued");
  });
});

describe("failed jobs", () => {
  it("logs each failure with its name, id and tries, and tracks the last one", () => {
    captured.mockClear();
    startWorker({} as never);
    const failed = bull.listeners.get("failed")!;
    const err = new Error("no answer");
    failed({ name: "push", id: "42", attemptsMade: 2, opts: { attempts: 5 } }, err);
    expect(logged.warn).toHaveBeenCalledWith(
      { err, job: "push", jobId: "42", attempt: 2, attempts: 5 },
      "job failed, will be tried again",
    );
    expect(captured).not.toHaveBeenCalled();

    failed({ name: "push", id: "42", attemptsMade: 5, opts: { attempts: 5 } }, err);
    expect(logged.error).toHaveBeenCalledWith(expect.objectContaining({ jobId: "42", attempt: 5 }), "job failed for good");
    expect(captured).toHaveBeenCalledWith(err, expect.objectContaining({ job: "push", jobId: "42" }));

    // An account's server that is down is theirs to fix.
    captured.mockClear();
    failed({ name: "webhookDelivery", id: "9", attemptsMade: 10, opts: { attempts: 10 } }, err);
    expect(captured).not.toHaveBeenCalled();
  });
});
