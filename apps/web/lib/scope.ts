"use client";

import type { MeResponse, MyAccount } from "@messages/shared-types";
import { useSyncExternalStore } from "react";

/** Whose messages the team member is looking at: one organization, one account, or everything (null). */
export type Scope = { type: "organization" | "account"; id: string } | null;

const STORAGE_KEY = "messages.scope";
const listeners = new Set<() => void>();
// Used when storage is unavailable (private mode).
let fallback: string | null = null;

function read(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return fallback;
  }
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

export function setScope(scope: Scope) {
  fallback = scope && `${scope.type}:${scope.id}`;
  try {
    if (fallback) window.localStorage.setItem(STORAGE_KEY, fallback);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // The choice just won't outlive this page.
  }
  listeners.forEach((notify) => notify());
}

/** The chosen scope, or null when it is no longer among what the user can reach. */
export function useScope(me: MeResponse | null): Scope {
  const stored = useSyncExternalStore(subscribe, read, () => null);
  if (!stored || !me) return null;
  const [type, id] = stored.split(":");
  if (type === "account" && me.accounts.some((a) => a.id === id)) return { type, id: id! };
  if (type === "organization" && me.memberships.some((m) => m.organization.id === id)) return { type, id: id! };
  return null;
}

/**
 * The scope as stored, before knowing whether the user still reaches it, so the inbox can be asked
 * for without waiting for their accounts: the API leaves out whatever they can't read.
 */
export function useStoredScope(): Scope {
  const stored = useSyncExternalStore(subscribe, read, () => null);
  const [type, id] = stored?.split(":") ?? [];
  return (type === "account" || type === "organization") && id ? { type, id } : null;
}

export function inScope(scope: Scope, account: MyAccount): boolean {
  if (!scope) return true;
  return scope.type === "account" ? account.id === scope.id : account.organizationId === scope.id;
}
