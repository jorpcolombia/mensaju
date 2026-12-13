"use client";

import type { RequestOtpRequest, VerifyOtpRequest, VerifyOtpResponse } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Brand } from "../../components/Brand";
import { apiFetch } from "../../lib/api";
import { saveCustomerSession } from "../../lib/customerAuth";
import { friendlyError } from "../../lib/errors";

const CHANNELS: { value: RequestOtpRequest["channel"]; label: string }[] = [
  { value: "sms", label: "Mensaje de texto" },
  { value: "whatsapp", label: "WhatsApp" },
];

export default function CustomerLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState<RequestOtpRequest["channel"]>("sms");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestCode() {
    setBusy(true);
    setError(null);
    try {
      const body: RequestOtpRequest = { channel, phone };
      await apiFetch("/auth/otp/request", null, { method: "POST", body: JSON.stringify(body) });
      setCodeSent(true);
    } catch (err) {
      setError(friendlyError(err, "No pudimos enviar el código. Revisa el número e inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode() {
    setBusy(true);
    setError(null);
    try {
      const body: VerifyOtpRequest = { phone, code: code.trim() };
      const res = await apiFetch<VerifyOtpResponse>("/auth/otp/verify", null, {
        method: "POST",
        body: JSON.stringify(body),
      });
      saveCustomerSession({ token: res.token, customerId: res.customer.id });
      router.push("/c/conversations");
    } catch (err) {
      setError(friendlyError(err, "El código no es correcto o ya venció."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
      </header>
      <main>
        {!codeSent ? (
          <>
            <h1>Entra a tus mensajes</h1>
            <p className="muted">Te enviamos un código a tu teléfono. No necesitas contraseña.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void requestCode();
              }}
            >
              <label className="field">
                <span>Número de teléfono</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-describedby="ayuda-telefono"
                />
                <small id="ayuda-telefono">Con el indicativo del país, por ejemplo +57 300 123 4567</small>
              </label>
              <fieldset className="opciones">
                <legend>Recibir el código por</legend>
                {CHANNELS.map(({ value, label }) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="channel"
                      value={value}
                      checked={channel === value}
                      onChange={() => setChannel(value)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <button className="btn primary" disabled={busy || !phone.trim()}>
                {busy ? "Enviando…" : "Enviar código"}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1>Escribe el código</h1>
            <p className="muted">
              Lo enviamos a {phone} por {channel === "sms" ? "mensaje de texto" : "WhatsApp"}.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void verifyCode();
              }}
            >
              <label className="field">
                <span>Código</span>
                <input
                  className="codigo"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
              <button className="btn primary" disabled={busy || !code.trim()}>
                {busy ? "Entrando…" : "Entrar"}
              </button>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setCodeSent(false);
                  setCode("");
                  setError(null);
                }}
              >
                Usar otro número
              </button>
            </form>
          </>
        )}
        {error && (
          <p className="alert" role="alert" style={{ marginTop: 20 }}>
            {error}
          </p>
        )}
      </main>
    </div>
  );
}
