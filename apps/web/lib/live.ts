import type { TypingKind, TypingRequest } from "@messages/shared-types";
import { useSyncExternalStore } from "react";
import { apiFetch } from "./api";

/** What the other side of each conversation is doing now. */
interface Activity {
  typing?: TypingKind;
  /** They have the conversation open. */
  online?: boolean;
}

const IDLE: Activity = {};
/** How often someone who keeps writing says so, and how long the notice lasts without another one. */
const REPORT_EVERY_MS = 3000;
const LASTS_MS = 5000;

const activities = new Map<string, Activity>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function change(conversationId: string, activity: Activity) {
  activities.set(conversationId, { ...activities.get(conversationId), ...activity });
  listeners.forEach((notify) => notify());
}

/** Without `kind`, they stopped, e.g. because the message arrived. */
export function showTyping(conversationId: string, kind?: TypingKind): void {
  clearTimeout(timers.get(conversationId));
  if (kind) timers.set(conversationId, setTimeout(() => showTyping(conversationId), LASTS_MS));
  if (activities.get(conversationId)?.typing !== kind) change(conversationId, { typing: kind });
}

export function showOnline(conversationId: string, online: boolean): void {
  if (Boolean(activities.get(conversationId)?.online) !== online) change(conversationId, { online });
}

export function useActivity(conversationId: string): Activity {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => void listeners.delete(notify);
    },
    () => activities.get(conversationId) ?? IDLE,
    () => IDLE,
  );
}

const reportedAt = new Map<string, number>();

/** Tells the other side that one is writing or recording. Call it as often as it happens. */
export async function reportTyping(
  conversationId: string,
  kind: TypingKind,
  getToken: () => Promise<string | null>,
): Promise<void> {
  const now = Date.now();
  if (now - (reportedAt.get(conversationId) ?? 0) < REPORT_EVERY_MS) return;
  reportedAt.set(conversationId, now);
  const body: TypingRequest = { kind };
  try {
    await apiFetch(`/conversations/${conversationId}/typing`, await getToken(), {
      method: "POST",
      body: JSON.stringify(body),
    });
  } catch {
    // Not worth a warning: the message itself will say if there is a problem.
  }
}

/** After sending, so that writing again right away shows again. */
export const forgetTyping = (conversationId: string) => void reportedAt.delete(conversationId);
