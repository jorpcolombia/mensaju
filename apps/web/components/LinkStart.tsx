"use client";

import type { StartConversationResponse } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { clearCustomerSession, useCustomerSession } from "../lib/customerAuth";
import { startDraft } from "../lib/drafts";
import { friendlyError } from "../lib/errors";
import { timeThere } from "../lib/places";
import { CustomerLogin } from "./CustomerLogin";

/** Opens the conversation with the account of a public link, after signing in if needed. */
export function LinkStart({
  accountId,
  name,
  timeZone,
  text,
}: {
  accountId: string;
  name: string;
  timeZone?: string;
  /** Left written in the conversation, for the customer to send or change. */
  text?: string;
}) {
  const router = useRouter();
  const { session, ready, getToken } = useCustomerSession();
  /** What happened here to the session, over the one found when opening the page. */
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => setTime(timeZone ? timeThere(timeZone) : null), [timeZone]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const { conversation } = await apiFetch<StartConversationResponse>("/conversations", await getToken(), {
        method: "POST",
        body: JSON.stringify({ accountId }),
      });
      if (text) startDraft(conversation.id, text);
      router.push(`/c/conversations/${conversation.id}`);
    } catch (err) {
      setBusy(false);
      if (String(err).includes(" 401 ")) {
        clearCustomerSession();
        setSignedIn(false);
      } else {
        setError(friendlyError(err, "No pudimos abrir la conversación. Inténtalo de nuevo."));
      }
    }
  }

  if (!ready) return <p className="muted">Cargando…</p>;
  return (
    <div className="pila">
      {time && <p className="muted">Hora local allá: {time}</p>}
      {text && (
        <div className="burbuja mia">
          <p>{text}</p>
        </div>
      )}
      {(signedIn ?? Boolean(session)) ? (
        <button className="btn primary" disabled={busy} onClick={() => void start()}>
          {busy ? "Abriendo…" : `Escribirle a ${name}`}
        </button>
      ) : (
        <div>
          <CustomerLogin
            onDone={() => {
              setSignedIn(true);
              void start();
            }}
          >
            <h2>Entra para escribirle</h2>
            <p className="muted">Te enviamos un código a tu teléfono. No necesitas contraseña.</p>
          </CustomerLogin>
        </div>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
