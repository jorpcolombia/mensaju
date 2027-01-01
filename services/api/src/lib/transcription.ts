import { createHash } from "node:crypto";
import { Conversation, Message, type AttachmentDoc, type MessageDoc } from "@messages/db";
import { env } from "../env.js";
import { conversationChannelName, publish } from "./ably.js";
import { toMessageDto } from "./dto.js";
import { logger } from "./logger.js";
import { webhookMessage } from "./messageDelivery.js";
import { redis } from "./redis.js";
import { getObject } from "./s3.js";
import { emitWebhookEvent } from "./webhooks.js";

// Voice notes are written out in the background by Whisper on Cloudflare Workers AI, the cheapest
// service found when this was made (December 2026): about 214 minutes a day for free, then US$0.0005
// a minute, with no minimum per file. Each recording is paid for once: a forward keeps its text, and
// the copies of a broadcast share it.

const MODEL = "@cf/openai/whisper-large-v3-turbo";
/** About half an hour of a voice note. Longer ones are left as they are. */
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_CHARACTERS = 20_000;
const TIMEOUT_MS = 60_000;
/** Long enough for the copies of a broadcast, which hold the same recording. */
const SHARED_SECONDS = 60 * 60;
/** Workers AI's code for "you have used up your daily free allocation". */
const FREE_ALLOWANCE_SPENT = 3036;

const voiceNote = (message: Pick<MessageDoc, "attachments">): AttachmentDoc | undefined =>
  message.attachments.find((a) => a.type === "audio" && a.waveform?.length);

/** Whether a message has a voice note still to be written out, and there is a service to do it. */
export function needsTranscript(message: Pick<MessageDoc, "attachments">): boolean {
  if (!env.cloudflareAccountId || !env.cloudflareAiToken) return false;
  const voice = voiceNote(message);
  return Boolean(voice && !voice.transcript);
}

interface WorkersAiAnswer {
  result?: { text?: string };
  errors?: { code?: number; message?: string }[];
}

/**
 * What is said in a recording, in the language it is spoken; empty if nothing is. Null when asking
 * again would not help. Throws when it might, for the job to be tried again.
 */
export async function transcribe(audio: Buffer): Promise<string | null> {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.cloudflareAccountId}/ai/run/${MODEL}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${env.cloudflareAiToken}`, "Content-Type": "application/json" },
      // Without the silences, where Whisper makes words up, nor the text before, which it may repeat.
      body: JSON.stringify({ audio: audio.toString("base64"), vad_filter: true, condition_on_previous_text: false }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  const answer = (await res.json().catch(() => ({}))) as WorkersAiAnswer;
  if (res.ok && typeof answer.result?.text === "string") return answer.result.text.trim().slice(0, MAX_CHARACTERS);

  const errors = answer.errors?.map(({ code, message }) => ({ code, message }));
  if (errors?.some((e) => e.code === FREE_ALLOWANCE_SPENT)) {
    logger.warn({ errors }, "voice note not transcribed: today's free allowance is spent");
    return null;
  }
  if (res.ok || res.status === 429 || res.status >= 500) {
    throw new Error(`Workers AI answered ${res.status}: ${JSON.stringify(errors)}`);
  }
  logger.error({ status: res.status, errors }, "voice note not transcribed: Workers AI refused it");
  return null;
}

/** Adds to a voice note what is said in it, and tells both sides and the account's server. */
export async function addTranscript(messageId: string): Promise<void> {
  const message = await Message.findById(messageId);
  if (!message || message.deletedAt || !needsTranscript(message)) return;
  const { s3Key } = voiceNote(message)!;
  const audio = await getObject(s3Key);
  if (!audio?.length || audio.length > MAX_BYTES) return;

  const sharedKey = `transcript:${createHash("sha256").update(audio).digest("hex")}`;
  let transcript = await redis.get(sharedKey);
  if (transcript === null) {
    transcript = await transcribe(audio);
    if (transcript === null) return;
    await redis.set(sharedKey, transcript, "EX", SHARED_SECONDS);
  }
  if (!transcript) return;

  // Only if it is still there: it may have been deleted meanwhile.
  const updated = await Message.findOneAndUpdate(
    { _id: message._id, deletedAt: { $exists: false }, "attachments.s3Key": s3Key },
    { $set: { "attachments.$.transcript": transcript } },
    { new: true },
  );
  if (!updated) return;
  const conversation = await Conversation.findById(updated.conversationId).select("_id accountId customerId");
  if (!conversation) return;
  await Promise.allSettled([
    publish(conversationChannelName(String(conversation._id)), "message.updated", toMessageDto(updated)),
    emitWebhookEvent(conversation.accountId, "message.updated", webhookMessage(conversation, updated)),
  ]);
}
