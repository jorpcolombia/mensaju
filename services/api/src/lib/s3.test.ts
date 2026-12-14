import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buildAttachmentKey, presignDownload } from "./s3.js";

beforeEach(() => {
  vi.stubEnv("S3_BUCKET", "bucket");
  vi.stubEnv("S3_REGION", "us-east-1");
  vi.stubEnv("AWS_ACCESS_KEY_ID", "id");
  vi.stubEnv("AWS_SECRET_ACCESS_KEY", "secret");
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("gives the same download link for a while, always with at least half its life left", async () => {
  const at = (time: string) => {
    vi.setSystemTime(new Date(`2026-01-15T${time}Z`));
    return presignDownload("a/b.png", { expiresInSeconds: 3600 });
  };
  const first = await at("10:00:00");
  expect(first).toContain("X-Amz-Date=20260115T100000Z");
  expect(await at("10:29:59")).toBe(first);
  expect(await at("10:30:00")).toContain("X-Amz-Date=20260115T103000Z");
});

it("keeps a document's name, whatever characters it has", async () => {
  const url = new URL(await presignDownload("a/b.pdf", { fileName: "Factura (año 1).pdf" }));
  expect(url.searchParams.get("response-content-disposition")).toBe(
    "attachment; filename*=UTF-8''Factura%20%28a%C3%B1o%201%29.pdf",
  );
});

it("leaves codecs out of an attachment's file name", () => {
  const key = buildAttachmentKey({ accountId: "a", conversationId: "c", mimeType: "audio/webm;codecs=opus" });
  expect(key).toMatch(/\.webm$/);
});
