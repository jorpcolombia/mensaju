"use client";

import { useAuth } from "@clerk/nextjs";
import type { MeResponse } from "@messages/shared-types";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { apiFetch } from "./api";

/** Photo URLs last an hour, so the shared copy is renewed well before that. */
const MAX_AGE_MS = 5 * 60 * 1000;

interface Cache {
  userId: string | null;
  me: MeResponse | null;
  error: unknown;
  loadedAt: number;
}
const EMPTY: Cache = { userId: null, me: null, error: null, loadedAt: 0 };
let cache = EMPTY;
let pending: { userId: string; promise: Promise<void> } | null = null;
const listeners = new Set<() => void>();

function publish(next: Cache) {
  cache = next;
  listeners.forEach((notify) => notify());
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

async function fetchMe(userId: string, getToken: () => Promise<string | null>) {
  try {
    const me = await apiFetch<MeResponse>("/users/me", await getToken());
    publish({ userId, me, error: null, loadedAt: Date.now() });
  } catch (error) {
    // Keep what was already on screen for this user.
    publish({ userId, me: cache.userId === userId ? cache.me : null, error, loadedAt: 0 });
  }
}

/** The signed-in user's organizations and accounts, shared by every component that shows them. */
export function useMe() {
  const { userId, getToken } = useAuth();
  const current = useSyncExternalStore(subscribe, () => cache, () => EMPTY);

  useEffect(() => {
    if (!userId || pending?.userId === userId) return;
    if (cache.userId === userId && Date.now() - cache.loadedAt < MAX_AGE_MS) return;
    const promise = fetchMe(userId, getToken).finally(() => (pending = null));
    pending = { userId, promise };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  /** Call after changing an organization or account. */
  const reload = useCallback(async () => {
    if (userId) await fetchMe(userId, getToken);
  }, [userId, getToken]);

  const mine = current.userId === userId;
  return { me: mine ? current.me : null, error: mine ? current.error : null, reload };
}
