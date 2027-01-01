"use client";

import type { Label, ListLabelsResponse, ListQuickRepliesResponse, QuickReply } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { apiFetch } from "./api";
import { useStableCallback } from "./useLatest";

// An account's labels and quick replies, loaded once per account for the page's life:
// every thread and row of the same account shares them.

const labelCache = new Map<string, Promise<Label[]>>();
const replyCache = new Map<string, Promise<QuickReply[]>>();

function cached<T>(cache: Map<string, Promise<T[]>>, key: string, load: () => Promise<T[]>): Promise<T[]> {
  let found = cache.get(key);
  if (!found) {
    found = load().catch((err) => {
      cache.delete(key);
      throw err;
    });
    cache.set(key, found);
  }
  return found;
}

/** The labels of every account the signed-in user reads, by id. */
export function useAllLabels(getToken: () => Promise<string | null>, enabled = true): Map<string, Label> {
  const [labels, setLabels] = useState<Map<string, Label>>(() => new Map());
  const token = useStableCallback(getToken);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    cached(labelCache, "*", async () => (await apiFetch<ListLabelsResponse>("/labels", await token())).labels)
      .then((list) => live && setLabels(new Map(list.map((l) => [l.id, l]))))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [enabled, token]);
  return labels;
}

/** Forget what was loaded, after labels change. */
export function forgetLabels() {
  labelCache.clear();
}

export function useQuickReplies(accountId: string | undefined, getToken: () => Promise<string | null>): QuickReply[] {
  const [replies, setReplies] = useState<QuickReply[]>([]);
  const token = useStableCallback(getToken);
  useEffect(() => {
    if (!accountId) return;
    let live = true;
    cached(replyCache, accountId, async () => {
      const path = `/quick-replies?accountId=${accountId}`;
      return (await apiFetch<ListQuickRepliesResponse>(path, await token())).quickReplies;
    })
      .then((list) => live && setReplies(list))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [accountId, token]);
  return replies;
}

/** A quick reply's text for one conversation: {nombre} and {cuenta} filled in. */
export function fillQuickReply(text: string, { customer, account }: { customer?: string; account?: string }): string {
  return text
    .replaceAll("{nombre}", customer ?? "")
    .replaceAll("{cuenta}", account ?? "")
    .replace(/ +([,.!?])/g, "$1")
    .trim();
}
