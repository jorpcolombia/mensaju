"use client";

import { useAuth } from "@clerk/nextjs";
import type { QrLogin, QrLoginWebStatus } from "@messages/shared-types";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { ApiError, apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { useT } from "./I18n";

type Shown =
  | { name: "idle" }
  | { name: "showing"; login: QrLogin; svg: string; status: QrLoginWebStatus }
  | { name: "done" | "rejected" | "expired" };

/**
 * Entering the Mensaju app on a phone by scanning a code shown here (services/api/src/lib/qrLogin.ts).
 * Once the app scans it, the person is asked here whether to let that phone in: a photo of the code is
 * not enough.
 */
export function PhoneQr() {
  const t = useT();
  const { isSignedIn, getToken } = useAuth();
  const [shown, setShown] = useState<Shown>({ name: "idle" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const token = useRef(getToken);
  token.current = getToken;

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const login = await apiFetch<QrLogin>("/auth/qr", await token.current(), { method: "POST" });
      const svg = await QRCode.toString(login.content, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
      setShown({ name: "showing", login, svg, status: { state: "waiting" } });
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos crear el código. Inténtalo de nuevo.")));
    } finally {
      setBusy(false);
    }
  }

  const loginId = shown.name === "showing" ? shown.login.id : null;
  useEffect(() => {
    if (!loginId) return;
    let current = true;
    const ask = async () => {
      try {
        const status = await apiFetch<QrLoginWebStatus>(`/auth/qr/${loginId}`, await token.current());
        if (!current) return;
        if (status.state === "approved") setShown({ name: "done" });
        else if (status.state === "rejected") setShown({ name: "rejected" });
        else setShown((s) => (s.name === "showing" ? { ...s, status } : s));
      } catch (err) {
        if (current && err instanceof ApiError && err.code === "login_expired") setShown({ name: "expired" });
      }
    };
    const timer = setInterval(() => void ask(), 2000);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [loginId]);

  async function decide(approve: boolean) {
    if (!loginId) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/auth/qr/${loginId}/${approve ? "approve" : "reject"}`, await token.current(), {
        method: "POST",
      });
      setShown({ name: approve ? "done" : "rejected" });
    } catch (err) {
      setError(friendlyError(t, err));
    } finally {
      setBusy(false);
    }
  }

  // The code opens a Clerk session, which only a signed-in user has to give.
  if (!isSignedIn) return null;

  return (
    <section>
      <h2>{t("Entra en tu celular")}</h2>
      <p className="muted">
        {t("Abre la app de Mensaju en tu celular, toca «Entrar con código QR» y apunta la cámara a este código.")}
      </p>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {shown.name === "showing" && shown.status.state === "waiting" && (
        <div className="stack">
          <div
            className="codigo-qr"
            role="img"
            aria-label={t("Código QR para entrar en tu celular")}
            // The SVG is drawn here by the qrcode library from our own `content`.
            dangerouslySetInnerHTML={{ __html: shown.svg }}
          />
          <p className="muted">{t("Vence en unos minutos. No lo compartas: sirve para entrar como tú.")}</p>
          <div className="row">
            <button type="button" className="btn" onClick={() => setShown({ name: "idle" })}>
              {t("Cancelar")}
            </button>
          </div>
        </div>
      )}

      {shown.name === "showing" && shown.status.state === "scanned" && (
        <div className="stack">
          <p>
            {t.rich(
              "¿Dejar entrar a {0} como tú?",
              <strong key="device" className="sin-cortar">
                {shown.status.device}
              </strong>,
            )}
          </p>
          <p className="muted">{t("Si no fuiste tú quien escaneó el código, di que no.")}</p>
          <div className="row">
            <button type="button" className="btn primary" disabled={busy} onClick={() => void decide(true)}>
              {t("Sí, dejarlo entrar")}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => void decide(false)}>
              {t("No")}
            </button>
          </div>
        </div>
      )}

      {shown.name === "done" && <p>{t("Listo. Ya puedes usar Mensaju en tu celular.")}</p>}
      {shown.name === "rejected" && <p className="muted">{t("No dejamos entrar a ese celular.")}</p>}
      {shown.name === "expired" && <p className="muted">{t("El código venció.")}</p>}

      {(shown.name === "idle" || shown.name === "done" || shown.name === "rejected" || shown.name === "expired") && (
        <div className="row">
          <button type="button" className="btn" disabled={busy} onClick={() => void start()}>
            {shown.name === "idle" ? t("Mostrar código QR") : t("Mostrar otro código")}
          </button>
        </div>
      )}
    </section>
  );
}
