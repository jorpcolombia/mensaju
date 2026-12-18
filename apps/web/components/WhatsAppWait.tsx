"use client";

import type { WhatsAppLogin, WhatsAppLoginStatusResponse } from "@messages/shared-types";
import { useEffect, useRef } from "react";
import { ApiError, apiFetch } from "../lib/api";
import { useT } from "./I18n";

const CHECK_EVERY_MS = 3000;

/** Shows the code to send from WhatsApp and waits for it to arrive. */
export function WhatsAppWait({
  login,
  entering,
  onReady,
  onExpired,
  onCancel,
}: {
  login: WhatsAppLogin;
  entering: boolean;
  onReady: () => void;
  onExpired: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const latest = useRef({ onReady, onExpired });
  useEffect(() => {
    latest.current = { onReady, onExpired };
  });

  useEffect(() => {
    let done = false;
    let checking = false;
    async function check() {
      if (done || checking) return;
      checking = true;
      try {
        const { ready } = await apiFetch<WhatsAppLoginStatusResponse>("/auth/whatsapp/status", null, {
          method: "POST",
          body: JSON.stringify({ id: login.id }),
        });
        if (ready && !done) {
          done = true;
          latest.current.onReady();
        }
      } catch (err) {
        // Anything else may be the connection, so it keeps trying.
        if (!done && err instanceof ApiError && err.code === "login_expired") {
          done = true;
          latest.current.onExpired();
        }
      } finally {
        checking = false;
      }
    }
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    // On a phone the page is asleep while the person is in WhatsApp.
    const onReturn = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      done = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [login.id]);

  return (
    <>
      <h1>{t("Envíanos este código por WhatsApp")}</h1>
      <p className="muted">
        {t("Ábrelo, envía el mensaje que ya está escrito y vuelve aquí. Entrarás sin hacer nada más.")}
      </p>
      <p className="codigo codigo-envio">{login.code}</p>
      <div className="pila">
        <a className="btn primary" href={login.url} target="_blank" rel="noopener noreferrer">
          {t("Abrir WhatsApp")}
        </a>
        <p className="espera" role="status">
          {entering ? t("Entrando…") : t("Esperando tu mensaje…")}
        </p>
        <p className="muted">
          {t(
            "También puedes escribir el código desde tu teléfono al {0}. No lo compartas con nadie.",
            "+1 555 911 5743",
          )}
        </p>
        <button type="button" className="link-btn" onClick={onCancel}>
          {t("Entrar de otra forma")}
        </button>
      </div>
    </>
  );
}
