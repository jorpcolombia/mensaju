"use client";

import type { useClerk } from "@clerk/nextjs";

/**
 * Opens a Clerk session with a sign-in token the server made (`signInTicket`). False when Clerk
 * refuses it: whoever called goes on without it.
 */
export async function signInWithTicket(clerk: ReturnType<typeof useClerk>, ticket: string): Promise<boolean> {
  try {
    if (!clerk.client) return false;
    const signIn = await clerk.client.signIn.create({ strategy: "ticket", ticket });
    if (signIn.status !== "complete" || !signIn.createdSessionId) return false;
    await clerk.setActive({ session: signIn.createdSessionId });
    return true;
  } catch (err) {
    console.warn("Clerk did not take the sign-in ticket", err);
    return false;
  }
}
