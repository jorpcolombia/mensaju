"use client";

import { useCallback, useEffect, useState } from "react";
import { turnOffNotifications } from "./notifications";

const STORAGE_KEY = "messages.customerSession";

export interface CustomerSession {
  token: string;
  customerId: string;
  /** They signed in with Clerk, which stays signed in on its own. */
  clerk?: boolean;
}

function read(): CustomerSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustomerSession) : null;
  } catch {
    return null;
  }
}

export function saveCustomerSession(session: CustomerSession): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode); the session just won't persist.
  }
}

export function clearCustomerSession(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Customers hold a JWT issued by the API, however they signed in. `ready` flips once localStorage has been read, so pages can avoid
 * redirecting to login before the stored session is known.
 */
export function useCustomerSession() {
  const [session, setSession] = useState<CustomerSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSession(read());
    setReady(true);
  }, []);

  const getToken = useCallback(async () => read()?.token ?? null, []);

  const signOut = useCallback(() => {
    void turnOffNotifications("customer");
    clearCustomerSession();
    setSession(null);
  }, []);

  return { session, ready, getToken, signOut };
}
