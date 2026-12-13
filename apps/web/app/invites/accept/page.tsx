"use client";

import { SignedIn, SignedOut, useAuth } from "@clerk/nextjs";
import type { AcceptInviteResponse } from "@messages/shared-types";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Brand } from "../../../components/Brand";
import { SignIn } from "../../../components/SignIn";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";

function AcceptInvite() {
  const { getToken } = useAuth();
  const router = useRouter();
  const inviteId = useSearchParams().get("invite");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    if (!inviteId) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await apiFetch<AcceptInviteResponse>("/organizations/invites/accept", token, {
        method: "POST",
        body: JSON.stringify({ inviteId }),
      });
      router.push(`/panel/organizations/${res.organization.id}`);
    } catch (err) {
      setError(friendlyError(err, "Esta invitación no es válida o ya venció. Pide que te envíen otra."));
      setBusy(false);
    }
  }

  if (!inviteId) {
    return <p className="alert">A este enlace le falta la invitación. Ábrelo de nuevo desde el correo que recibiste.</p>;
  }

  return (
    <div className="pila">
      <SignedOut>
        <p>Entra o crea un usuario con el mismo correo donde recibiste la invitación.</p>
        <SignIn label="Entrar o crear usuario" />
      </SignedOut>
      <SignedIn>
        <button className="btn primary" disabled={busy} onClick={() => void accept()}>
          {busy ? "Aceptando…" : "Aceptar invitación"}
        </button>
      </SignedIn>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
      </header>
      <main>
        <h1>Te invitaron a una organización</h1>
        <Suspense>
          <AcceptInvite />
        </Suspense>
      </main>
    </div>
  );
}
