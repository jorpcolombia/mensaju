"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import type { MeResponse } from "@messages/shared-types";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { apiFetch } from "./api";
import { useStableCallback } from "./useLatest";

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
  const token = useStableCallback(getToken);

  useEffect(() => {
    if (!userId || pending?.userId === userId) return;
    if (cache.userId === userId && Date.now() - cache.loadedAt < MAX_AGE_MS) return;
    const promise = fetchMe(userId, token).finally(() => (pending = null));
    pending = { userId, promise };
  }, [userId, token]);

  /** Call after changing an organization or account. */
  const reload = useCallback(async () => {
    if (userId) await fetchMe(userId, getToken);
  }, [userId, getToken]);

  const mine = current.userId === userId;
  return { me: mine ? current.me : null, error: mine ? current.error : null, reload };
}

/** Copies the signed-in user's Clerk name and photo to our API. */
export const syncProfile = (token: string | null) => apiFetch("/users/me/sync", token, { method: "POST" });

/** The Clerk photo last sent, so a failed or still running sync is not repeated. */
let syncedPhoto: string | undefined;

/**
 * Keeps our copy of the photo in step when it is changed from Clerk's own user menu. The
 * webhook does the same for everyone else, only later.
 */
export function useClerkPhoto() {
  const { user } = useUser();
  const { getToken } = useAuth();
  const { me, reload } = useMe();
  const photo = user?.hasImage ? user.imageUrl : "";
  const ours = me?.user.imageUrl ?? "";
  const known = Boolean(user && me);

  useEffect(() => {
    if (!known || photo === ours || syncedPhoto === photo) return;
    syncedPhoto = photo;
    void (async () => {
      await syncProfile(await getToken());
      await reload();
    })().catch(() => {});
    // `ours` is left out: only a change made in Clerk should start a sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known, photo]);
}
