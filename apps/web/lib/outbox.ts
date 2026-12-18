"use client";

import type {
  Attachment,
  Message,
  MessageContact,
  MessageLocation,
  MessageReply,
  SendMessageRequest,
  SendMessageResponse,
  Sticker,
} from "@messages/shared-types";
import { useSyncExternalStore } from "react";
import { stickerAsKlipy } from "./klipy";
import { apiFetch } from "./api";
import { uploadAttachment, type VoiceInfo } from "./upload";

type GetToken = () => Promise<string | null>;

/** A message on its way out, shown in its thread from the moment it is sent. */
export interface OutgoingMessage {
  clientId: string;
  conversationId: string;
  createdAt: string;
  text?: string;
  files: { file: File; url: string }[];
  /** The only file is a voice note. */
  voice?: VoiceInfo;
  /** How much of the files is up, from 0 to 1. */
  progress?: number;
  sticker?: Sticker;
  location?: MessageLocation;
  contact?: MessageContact;
  interactive?: SendMessageRequest["interactive"];
  /** The option of a team's message the customer tapped; `text` is its title. */
  interactiveReply?: SendMessageRequest["interactiveReply"];
  poll?: SendMessageRequest["poll"];
  viewOnce?: boolean;
  replyTo?: MessageReply;
  /** Why it did not go out; it waits for a retry. */
  error?: string;
  /** Set once the API stored it, until its thread takes it over. */
  sent?: Message;
}

// Kept outside React so that a message keeps going out when its thread is closed.
const EMPTY: OutgoingMessage[] = [];
let outbox = new Map<string, OutgoingMessage[]>();
const listeners = new Set<() => void>();
const getTokens = new Map<string, GetToken>();
/** Files already uploaded, by position, so a retry does not send them again. */
const uploads = new Map<string, Attachment[]>();
const aborts = new Map<string, AbortController>();
/** Each conversation sends one message at a time, to keep their order. */
const queues = new Map<string, Promise<void>>();

/**
 * The file as picked here, by its S3 key, so what one just sent is not downloaded back. Only the last
 * MAX_LOCAL_URLS stay: each holds its file in memory, and an older one is downloaded like any other.
 */
const localUrls = new Map<string, string>();
const MAX_LOCAL_URLS = 30;
export const localAttachmentUrl = (s3Key: string) => localUrls.get(s3Key);

function keepLocalUrl(s3Key: string, url: string) {
  localUrls.set(s3Key, url);
  for (const [key, old] of localUrls) {
    if (localUrls.size <= MAX_LOCAL_URLS) break;
    localUrls.delete(key);
    URL.revokeObjectURL(old);
  }
}

function change(conversationId: string, update: (list: OutgoingMessage[]) => OutgoingMessage[]) {
  outbox = new Map(outbox).set(conversationId, update(outbox.get(conversationId) ?? EMPTY));
  listeners.forEach((notify) => notify());
}
const patch = (item: OutgoingMessage, changes: Partial<OutgoingMessage>) =>
  change(item.conversationId, (list) =>
    list.map((m) => (m.clientId === item.clientId ? { ...m, ...changes } : m)),
  );

async function deliver(item: OutgoingMessage) {
  // Clerk's tokens last about a minute and a video can take longer to go up: each request asks for one.
  const getToken = getTokens.get(item.clientId)!;
  const abort = new AbortController();
  aborts.set(item.clientId, abort);
  const total = item.files.reduce((sum, { file }) => sum + file.size, 0);
  const sent: number[] = [];
  const onProgress = (i: number, bytes: number) => {
    sent[i] = bytes;
    const progress = Math.min(1, sent.reduce((sum, n = 0) => sum + n, 0) / total);
    patch(item, { progress });
  };
  const done = uploads.get(item.clientId) ?? [];
  uploads.set(item.clientId, done);
  await Promise.all(
    item.files.map(async ({ file }, i) => {
      if (done[i]) return onProgress(i, file.size);
      const attachment = await uploadAttachment(file, { conversationId: item.conversationId }, await getToken(), {
        voice: item.voice,
        signal: abort.signal,
        onProgress: (bytes) => onProgress(i, bytes),
      });
      done[i] = attachment;
    }),
  );
  const body: SendMessageRequest = {
    conversationId: item.conversationId,
    clientId: item.clientId,
    attachments: done.length ? done : undefined,
    // One from KLIPY goes as what was picked there; the server keeps it as a sticker.
    stickerId: item.sticker && !item.sticker.provider ? item.sticker.id : undefined,
    klipy: item.sticker && stickerAsKlipy(item.sticker),
    location: item.location,
    contact: item.contact,
    interactive: item.interactive,
    interactiveReply: item.interactiveReply,
    poll: item.poll,
    viewOnce: item.viewOnce || undefined,
    // The tapped option already says what it answers.
    text: item.interactiveReply ? undefined : item.text,
    replyToId: item.interactiveReply ? undefined : item.replyTo?.messageId,
  };
  const { message } = await apiFetch<SendMessageResponse>("/messages", await getToken(), {
    method: "POST",
    body: JSON.stringify(body),
  });
  return message;
}

function queue(item: OutgoingMessage) {
  const send = async () => {
    // Given up on while it waited for its turn.
    if (!getTokens.has(item.clientId)) return;
    try {
      const sent = await deliver(item);
      // Its thread shows the stored message with the files picked here; see localUrls.
      uploads.get(item.clientId)?.forEach(({ s3Key }, i) => keepLocalUrl(s3Key, item.files[i]!.url));
      patch(item, { sent });
      uploads.delete(item.clientId);
      getTokens.delete(item.clientId);
    } catch (err) {
      // If it was cancelled, it is no longer in the list and this changes nothing.
      patch(item, { error: err instanceof Error ? err.message : String(err), progress: undefined });
    }
  };
  const last = queues.get(item.conversationId) ?? Promise.resolve();
  queues.set(item.conversationId, last.then(send));
}

export function sendMessage(
  conversationId: string,
  content: {
    text?: string;
    files?: File[];
    voice?: VoiceInfo;
    sticker?: Sticker;
    location?: MessageLocation;
    contact?: MessageContact;
    interactive?: SendMessageRequest["interactive"];
    interactiveReply?: SendMessageRequest["interactiveReply"];
    poll?: SendMessageRequest["poll"];
    viewOnce?: boolean;
    replyTo?: MessageReply;
  },
  getToken: GetToken,
): void {
  const item: OutgoingMessage = {
    ...content,
    conversationId,
    clientId: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    files: (content.files ?? []).map((file) => ({ file, url: URL.createObjectURL(file) })),
  };
  getTokens.set(item.clientId, getToken);
  change(conversationId, (list) => [...list, item]);
  queue(item);
}

export function retryMessage(item: OutgoingMessage): void {
  patch(item, { error: undefined });
  queue(item);
}

/** Forgets a message: it was given up on, even halfway, or its thread now shows the stored one. */
export function dropMessage(item: OutgoingMessage): void {
  change(item.conversationId, (list) => list.filter((m) => m.clientId !== item.clientId));
  if (item.sent) {
    aborts.delete(item.clientId);
    return;
  }
  aborts.get(item.clientId)?.abort();
  aborts.delete(item.clientId);
  uploads.delete(item.clientId);
  getTokens.delete(item.clientId);
  item.files.forEach(({ url }) => URL.revokeObjectURL(url));
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    for (const item of [...outbox.values()].flat()) if (item.error) retryMessage(item);
  });
}

/** What is on its way out in a conversation, as `useOutbox` shows it. */
export const outgoingMessages = (conversationId: string): OutgoingMessage[] => outbox.get(conversationId) ?? EMPTY;

export function useOutbox(conversationId: string): OutgoingMessage[] {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => void listeners.delete(notify);
    },
    () => outgoingMessages(conversationId),
    () => EMPTY,
  );
}
