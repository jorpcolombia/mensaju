"use client";

import { useAuth } from "@clerk/nextjs";
import type { ClerkSignInResponse } from "@messages/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "./api";

/**
 * The signed-in person as a customer: what organizations write to them, which the staff inbox shows
 * beside the conversations of their accounts. `needsPhone` until they have a verified phone, which
 * `/c` asks for.
 */
export type OwnCustomer =
  | { status: "loading" | "failed" }
  /** `waiting` when organizations already wrote to their email. */
  | { status: "needsPhone"; waiting: boolean }
  | { status: "ready"; customerId: string; getToken: () => Promise<string | null> };

/** One exchange per Clerk user and page load: it also ties to them what was written to their verified phone or email. */
const exchanges = new Map<string, Promise<ClerkSignInResponse | { waiting: boolean }>>();

export function useOwnCustomer(): OwnCustomer {
  const { userId, getToken } = useAuth();
  const [state, setState] = useState<OwnCustomer>({ status: "loading" });
  // Clerk renews `getToken` from time to time; that is no reason to ask again.
  const clerkToken = useRef(getToken);
  clerkToken.current = getToken;

  const exchange = useCallback(
    (clerkUserId: string) => {
      let pending = exchanges.get(clerkUserId);
      if (!pending) {
        pending = (async () => {
          try {
            return await apiFetch<ClerkSignInResponse>("/auth/clerk", await clerkToken.current(), {
              method: "POST",
              body: "{}",
            });
          } catch (err) {
            const text = String(err);
            if (text.includes("phone_required")) return { waiting: text.includes('"waiting":true') };
            throw err;
          }
        })();
        exchanges.set(clerkUserId, pending);
        // A failure, or a phone still missing, is tried again next time: they may go confirm it in /c.
        pending.then(
          (res) => "token" in res || exchanges.delete(clerkUserId),
          () => exchanges.delete(clerkUserId),
        );
      }
      return pending;
    },
    [],
  );

  useEffect(() => {
    if (!userId) return;
    let current = true;
    setState({ status: "loading" });
    exchange(userId)
      .then((res) => {
        if (!current) return;
        if (!("token" in res)) return setState({ status: "needsPhone", waiting: res.waiting });
        setState({
          status: "ready",
          customerId: res.customer.id,
          getToken: async () => {
            const res = await exchange(userId);
            return "token" in res ? res.token : null;
          },
        });
      })
      .catch(() => current && setState({ status: "failed" }));
    return () => {
      current = false;
    };
  }, [userId, exchange]);

  return state;
}
