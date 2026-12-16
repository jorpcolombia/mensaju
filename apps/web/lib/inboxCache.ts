"use client";

import type { Conversation } from "@messages/shared-types";

/**
 * The last first page of each inbox list, so that coming back to the inbox (or reloading the page)
 * shows it at once while the server is asked again. Kept for the tab only, and only for the person
 * who loaded it: another user signing in on the same tab starts empty.
 */
export interface CachedPage {
  conversations: Conversation[];
  nextCursor?: string;
  archivedCount?: number;
}

const STORAGE_KEY = "messages.inbox";
/** How many lists are kept: a few scopes and filters, not every search. */
const MAX_ENTRIES = 8;

let memory: { userId: string; entries: Record<string, CachedPage> } | null = null;

function load(userId: string): Record<string, CachedPage> {
  if (memory?.userId === userId) return memory.entries;
  let entries: Record<string, CachedPage> = {};
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null") as typeof memory;
    if (stored?.userId === userId) entries = stored.entries;
  } catch {
    // Unavailable or damaged: start empty.
  }
  memory = { userId, entries };
  return entries;
}

export function cachedPage(userId: string | null | undefined, key: string): CachedPage | undefined {
  if (!userId) return undefined;
  return load(userId)[key];
}

export function cachePage(userId: string | null | undefined, key: string, page: CachedPage): void {
  if (!userId) return;
  const entries = { ...load(userId) };
  delete entries[key];
  entries[key] = page;
  const keys = Object.keys(entries);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) delete entries[old];
  memory = { userId, entries };
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch {
    // Full or unavailable: the copy in memory still helps while the page is open.
  }
}
