"use client";

import { Show, useAuth } from "@clerk/nextjs";
import type { AcceptInviteResponse } from "@messages/shared-types";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Brand } from "../../../components/Brand";
import { LegalNotice } from "../../../components/LegalNotice";
import { SignIn } from "../../../components/SignIn";
import { ThemeMenu } from "../../../components/ThemeMenu";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";
import { useT } from "../../../components/I18n";

function AcceptInvite() {
  const t = useT();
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
      setError(
        friendlyError(
          t,
          err,
          t("Esta invitación no es válida o ya venció. Pide que te envíen otra."),
        ),
      );
      setBusy(false);
    }
  }

  if (!inviteId) {
    return (
      <p className="alert">
        {t("A este enlace le falta la invitación. Ábrelo de nuevo desde el correo que recibiste.")}
      </p>
    );
  }

  return (
    <div className="pila">
      <Show when="signed-out">
        <p>{t("Entra o crea un usuario con el mismo correo donde recibiste la invitación.")}</p>
        <SignIn label={t("Entrar o crear usuario")} />
        <LegalNotice />
      </Show>
      <Show when="signed-in">
        <button className="btn primary" disabled={busy} onClick={() => void accept()}>
          {busy ? t("Aceptando…") : t("Aceptar invitación")}
        </button>
      </Show>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function AcceptInvitePage() {
  const t = useT();
  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
        <div className="fin">
          <ThemeMenu />
        </div>
      </header>
      <main>
        <h1>{t("Te invitaron a una organización")}</h1>
        <Suspense>
          <AcceptInvite />
        </Suspense>
      </main>
    </div>
  );
}
