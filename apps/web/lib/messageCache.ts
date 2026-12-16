"use client";

import type { ListMessagesResponse, Message, MessageSenderType } from "@messages/shared-types";
import { apiFetch } from "./api";

/**
 * The newest messages of the threads opened lately, so a thread shows at once while the server is
 * asked again, and a thread about to be opened can be asked for before the click. Kept for the tab
 * only, and under whoever's session read them: another person on the same tab finds nothing.
 */

const STORAGE_KEY = "messages.threads";
/** Threads kept, the most recently opened ones. */
const MAX_THREADS = 20;
/** Messages kept per thread: what fills the screen. */
const MAX_MESSAGES = 30;
/** A request made ahead of a click is used only if the click comes soon after. */
const PREFETCH_FRESH_MS = 10_000;

type Entries = Record<string, Message[]>;
let memory: Entries | null = null;

function entries(): Entries {
  if (memory) return memory;
  try {
    memory = (JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null") as Entries | null) ?? {};
  } catch {
    memory = {};
  }
  return memory;
}

/**
 * Whose session a token is, read from the token itself (the `sub` of the Clerk session or of the
 * customer JWT). Only used to keep each person's copy apart; the server still checks every request.
 */
export function sessionOwner(token: string | null, viewer: MessageSenderType): string | null {
  const payload = token?.split(".")[1];
  if (!payload) return null;
  try {
    const { sub } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: unknown };
    return typeof sub === "string" && sub ? `${viewer}:${sub}` : null;
  } catch {
    return null;
  }
}

const key = (owner: string, conversationId: string) => `${owner}:${conversationId}`;

export function cachedMessages(owner: string | null, conversationId: string): Message[] | undefined {
  return owner ? entries()[key(owner, conversationId)] : undefined;
}

export function cacheMessages(owner: string | null, conversationId: string, messages: Message[]): void {
  if (!owner) return;
  const next = { ...entries() };
  delete next[key(owner, conversationId)];
  next[key(owner, conversationId)] = messages.slice(-MAX_MESSAGES);
  const keys = Object.keys(next);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_THREADS))) delete next[old];
  memory = next;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Full or unavailable: the copy in memory still helps while the page is open.
  }
}

/** How each side's inbox asks for its threads, so a row can ask before it is opened. */
const tokenSources = new Map<MessageSenderType, () => Promise<string | null>>();

export function registerTokenSource(viewer: MessageSenderType, getToken: () => Promise<string | null>) {
  tokenSources.set(viewer, getToken);
  return () => {
    if (tokenSources.get(viewer) === getToken) tokenSources.delete(viewer);
  };
}

const prefetches = new Map<string, { at: number; page: Promise<ListMessagesResponse> }>();

/** Starts loading a thread the person is about to open (pointer over it, or a finger on it). */
export function prefetchMessages(conversationId: string, viewer: MessageSenderType): void {
  const id = `${viewer}:${conversationId}`;
  const known = prefetches.get(id);
  if (known && Date.now() - known.at < PREFETCH_FRESH_MS) return;
  const getToken = tokenSources.get(viewer);
  if (!getToken) return;
  const page = (async () => {
    const token = await getToken();
    if (!token) throw new Error("no session");
    const page = await apiFetch<ListMessagesResponse>(`/conversations/${conversationId}/messages?`, token);
    cacheMessages(sessionOwner(token, viewer), conversationId, page.messages);
    return page;
  })();
  // Nobody may be waiting for it: a failure is only a click that loads as it always did.
  page.catch(() => prefetches.delete(id));
  prefetches.set(id, { at: Date.now(), page });
}

/** The page asked for ahead of the click, if it is recent enough to stand for asking now. */
export function takePrefetched(conversationId: string, viewer: MessageSenderType): Promise<ListMessagesResponse> | null {
  const id = `${viewer}:${conversationId}`;
  const known = prefetches.get(id);
  prefetches.delete(id);
  return known && Date.now() - known.at < PREFETCH_FRESH_MS ? known.page : null;
}
