import type { Attachment } from "@messages/shared-types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn();
const uploadAttachment = vi.fn();
vi.mock("./api", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));
vi.mock("./upload", () => ({ uploadAttachment: (...args: unknown[]) => uploadAttachment(...args) }));

const { outgoingMessages, retryMessage, sendMessage } = await import("./outbox");

/** A promise resolved from outside, to hold a request open. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const posts = () => apiFetch.mock.calls.filter(([path]) => path === "/messages");
const bodyOf = (call: unknown[]) => JSON.parse((call[2] as RequestInit).body as string);
let conversation = 0;

describe("outbox", () => {
  let conversationId: string;
  beforeEach(() => {
    apiFetch.mockReset();
    uploadAttachment.mockReset();
    conversationId = `c${++conversation}`;
  });

  it("sends one message of a conversation at a time, in order", async () => {
    const first = deferred<unknown>();
    apiFetch.mockImplementationOnce(() => first.promise).mockResolvedValue({ message: { id: "m2" } });
    sendMessage(conversationId, { text: "one" }, async () => "token");
    sendMessage(conversationId, { text: "two" }, async () => "token");
    await flush();
    expect(posts().map((call) => bodyOf(call).text)).toEqual(["one"]);
    first.resolve({ message: { id: "m1" } });
    await flush();
    expect(posts().map((call) => bodyOf(call).text)).toEqual(["one", "two"]);
    expect(outgoingMessages(conversationId).map((m) => m.sent?.id)).toEqual(["m1", "m2"]);
  });

  it("keeps the failed message, and its clientId when it is retried", async () => {
    apiFetch.mockRejectedValueOnce(new Error("Failed to fetch")).mockResolvedValue({ message: { id: "m1" } });
    sendMessage(conversationId, { text: "hello" }, async () => "token");
    await flush();
    const [failed] = outgoingMessages(conversationId);
    expect(failed!.error).toBe("Failed to fetch");
    retryMessage(failed!);
    await flush();
    const [first, second] = posts();
    expect(bodyOf(second!).clientId).toBe(bodyOf(first!).clientId);
    expect(outgoingMessages(conversationId)[0]).toMatchObject({ error: undefined, sent: { id: "m1" } });
  });

  it("asks for a fresh token before each upload and before sending", async () => {
    let issued = 0;
    const getToken = vi.fn(async () => `token-${++issued}`);
    uploadAttachment.mockImplementation(
      async (file: File): Promise<Attachment> =>
        ({ s3Key: `key-${file.name}`, type: "image", mimeType: "image/png", sizeBytes: file.size }) as Attachment,
    );
    apiFetch.mockResolvedValue({ message: { id: "m1" } });
    const files = [new File(["a"], "a.png", { type: "image/png" }), new File(["b"], "b.png", { type: "image/png" })];
    sendMessage(conversationId, { files }, getToken);
    await flush();
    const uploadTokens = uploadAttachment.mock.calls.map((call) => call[2]);
    const [post] = posts();
    expect(new Set([...uploadTokens, post![1]]).size).toBe(3);
    expect(bodyOf(post!).attachments.map((a: Attachment) => a.s3Key)).toEqual(["key-a.png", "key-b.png"]);
  });

  it("does not upload a file again on retry", async () => {
    uploadAttachment.mockResolvedValue({ s3Key: "key", type: "image", mimeType: "image/png", sizeBytes: 1 });
    apiFetch.mockRejectedValueOnce(new Error("Failed to fetch")).mockResolvedValue({ message: { id: "m1" } });
    sendMessage(conversationId, { files: [new File(["a"], "a.png", { type: "image/png" })] }, async () => "t");
    await flush();
    retryMessage(outgoingMessages(conversationId)[0]!);
    await flush();
    expect(uploadAttachment).toHaveBeenCalledTimes(1);
    expect(posts()).toHaveLength(2);
  });
});
