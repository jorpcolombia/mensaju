import { afterEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.CLOUDFLARE_ACCOUNT_ID = "acc";
  process.env.CLOUDFLARE_AI_TOKEN = "tok";
});
vi.mock("./redis.js", () => ({ redis: {} }));

import { needsTranscript, transcribe } from "./transcription.js";

const voice = { type: "audio" as const, s3Key: "k", mimeType: "audio/mp4", sizeBytes: 1, waveform: [1] };

function answer(status: number, body: unknown) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("needsTranscript", () => {
  it("is only for voice notes that have none yet", () => {
    expect(needsTranscript({ attachments: [voice] })).toBe(true);
    expect(needsTranscript({ attachments: [{ ...voice, transcript: "hola" }] })).toBe(false);
    expect(needsTranscript({ attachments: [{ ...voice, waveform: undefined }] })).toBe(false);
    expect(needsTranscript({ attachments: [] })).toBe(false);
  });
});

describe("transcribe", () => {
  it("sends the recording and returns what is said", async () => {
    const fetchMock = answer(200, { success: true, result: { text: " Hola, ¿cómo va? " } });
    expect(await transcribe(Buffer.from("audio"))).toBe("Hola, ¿cómo va?");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toContain("/accounts/acc/ai/run/@cf/openai/whisper-large-v3-turbo");
    expect(JSON.parse(init.body as string).audio).toBe(Buffer.from("audio").toString("base64"));
  });

  it("gives up when the day's free allowance is spent or the audio is refused", async () => {
    answer(429, { errors: [{ code: 3036, message: "daily free allocation" }] });
    expect(await transcribe(Buffer.from("a"))).toBeNull();
    answer(400, { errors: [{ code: 5006, message: "invalid input" }] });
    expect(await transcribe(Buffer.from("a"))).toBeNull();
  });

  it("throws, to be tried again, when the service is busy or down", async () => {
    for (const status of [429, 503]) {
      answer(status, {});
      await expect(transcribe(Buffer.from("a"))).rejects.toThrow(String(status));
    }
  });
});
