"use client";

import { SignedIn, SignedOut, SignInButton, useAuth } from "@clerk/nextjs";
import type { AcceptInviteResponse } from "@messages/shared-types";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { apiFetch } from "../../../lib/api";

function AcceptInvite() {
  const { getToken } = useAuth();
  const router = useRouter();
  const inviteId = useSearchParams().get("invite");
  const [status, setStatus] = useState<string | null>(null);

  async function accept() {
    if (!inviteId) return;
    setStatus("Accepting…");
    try {
      const token = await getToken();
      const res = await apiFetch<AcceptInviteResponse>("/organizations/invites/accept", token, {
        method: "POST",
        body: JSON.stringify({ inviteId }),
      });
      router.push(`/panel/organizations/${res.organization.id}`);
    } catch (err) {
      const text = String((err as Error).message);
      if (text.includes("already_member")) setStatus("You already belong to this organization.");
      else if (text.includes("invite_email_mismatch"))
        setStatus("This invite was sent to a different email address. Sign in with that address.");
      else setStatus("This invite is invalid or has expired.");
    }
  }

  if (!inviteId) return <p>Missing invite link.</p>;

  return (
    <>
      <SignedOut>
        <p>Sign in or create an account to accept your invite.</p>
        <SignInButton />
      </SignedOut>
      <SignedIn>
        <button onClick={() => void accept()}>Accept invite</button>
      </SignedIn>
      {status && <p role="status">{status}</p>}
    </>
  );
}

export default function AcceptInvitePage() {
  return (
    <main>
      <h1>Join an organization</h1>
      <Suspense>
        <AcceptInvite />
      </Suspense>
    </main>
  );
}
