"use client";

import type { LinkVisitInput, StartConversationResponse } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, isApiError } from "../lib/api";
import { clearCustomerSession, useCustomerSession } from "../lib/customerAuth";
import { startDraft } from "../lib/drafts";
import { friendlyError } from "../lib/errors";
import { timeThere } from "../lib/places";
import { CustomerLogin } from "./CustomerLogin";
import { receivedHref } from "./ReceivedInbox";
import { useT } from "./I18n";

/** Opens the conversation with the account of a public link, after signing in if needed. */
export function LinkStart({
  accountId,
  name,
  timeZone,
  text,
  visit,
}: {
  accountId: string;
  name: string;
  timeZone?: string;
  /** Left written in the conversation, for the customer to send or change. */
  text?: string;
  /** Where they came from: the link, its text and its UTMs, kept for the account. */
  visit?: LinkVisitInput;
}) {
  const t = useT();
  const router = useRouter();
  const { session, ready, getToken } = useCustomerSession();
  /** What happened here to the session, over the one found when opening the page. */
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => setTime(timeZone ? timeThere(t, timeZone) : null), [t, timeZone]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const { conversation } = await apiFetch<StartConversationResponse>("/conversations", await getToken(), {
        method: "POST",
        body: JSON.stringify({ accountId, visit }),
      });
      if (text) startDraft(conversation.id, text);
      router.push(receivedHref(conversation.id));
    } catch (err) {
      setBusy(false);
      if (isApiError(err, 401)) {
        clearCustomerSession();
        setSignedIn(false);
      } else {
        setError(friendlyError(t, err, t("No pudimos abrir la conversación. Inténtalo de nuevo.")));
      }
    }
  }

  if (!ready) return <p className="muted">{t("Cargando…")}</p>;
  return (
    <div className="pila">
      {time && <p className="muted">{t("Hora local allá: {0}", time)}</p>}
      {text && (
        <div className="burbuja mia">
          <p>{text}</p>
        </div>
      )}
      {(signedIn ?? Boolean(session)) ? (
        <button className="btn primary" disabled={busy} onClick={() => void start()}>
          {busy ? t("Abriendo…") : t("Escribirle a {0}", name)}
        </button>
      ) : (
        <div>
          <CustomerLogin
            onDone={() => {
              setSignedIn(true);
              void start();
            }}
          >
            <h2>{t("Entra para escribirle")}</h2>
            <p className="muted">{t("Escribe tu número de celular y te enviamos un código para entrar.")}</p>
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
