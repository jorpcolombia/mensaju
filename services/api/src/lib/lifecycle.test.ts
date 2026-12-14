import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, it, vi } from "vitest";

const steps: string[] = [];
const pingDb = vi.fn(async () => {});
vi.mock("@messages/db", () => ({ pingDb, disconnectDb: async () => void steps.push("database") }));
vi.mock("./redis.js", () => ({
  redis: { ping: async () => "PONG", disconnect: () => void steps.push("redis") },
}));
const { isHealthy, shutDown } = await import("./lifecycle.js");

it("is healthy only while the database answers", async () => {
  expect(await isHealthy()).toBe(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
  pingDb.mockRejectedValueOnce(new Error("down"));
  expect(await isHealthy()).toBe(false);
});

it("answers the request at hand before letting go of the databases", async () => {
  const server = createServer((_req, res) => {
    setTimeout(() => {
      steps.push("answered");
      res.end("ok");
    }, 100);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const answer = fetch(url).then((res) => res.text());
  await new Promise((resolve) => server.once("request", resolve));

  await shutDown(server, async () => void steps.push("worker"));
  expect(await answer).toBe("ok");
  expect(steps).toEqual(["worker", "answered", "database", "redis"]);
  await expect(fetch(url)).rejects.toThrow();
});
