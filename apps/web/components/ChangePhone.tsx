"use client";

import type {
  AuthMethodsResponse,
  ChangePhoneRequest,
  CustomerPhoneResponse,
  OtpChannel,
  RequestOtpRequest,
} from "@messages/shared-types";
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { editPhone, guessPhoneCountry, internationalNumber, phoneCountries } from "../lib/phoneCountries";
import { Captcha } from "./Captcha";
import { useT } from "./I18n";
import { PhoneCountryPicker } from "./PhoneCountryPicker";

/**
 * The person's phone, and moving to another one: a code goes to the new number (`POST /auth/otp/request`)
 * and, once typed, it replaces the old one (`POST /customers/me/phone`), which stops leading to them.
 */
export function ChangePhone({ getToken }: { getToken: () => Promise<string | null> }) {
  const t = useT();
  const countries = useMemo(() => phoneCountries(t), [t]);
  const [current, setCurrent] = useState<string | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [channels, setChannels] = useState<OtpChannel[]>([]);
  const [captchaKey, setCaptchaKey] = useState<string | undefined>();
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaRound, setCaptchaRound] = useState(0);
  const [country, setCountry] = useState("CO");
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setCountry(guessPhoneCountry());
    void (async () => {
      try {
        const res = await apiFetch<CustomerPhoneResponse>("/customers/me/phone", await getToken());
        setCurrent(res.phone);
      } catch {
        setCurrent(null);
      }
    })();
    apiFetch<AuthMethodsResponse>("/auth/methods", null).then(
      (methods) => {
        setChannels(methods.otpChannels);
        setCaptchaKey(methods.captchaSiteKey);
      },
      () => {},
    );
  }, [getToken]);

  async function attempt(work: () => Promise<void>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(friendlyError(t, err, fallback));
    } finally {
      setBusy(false);
    }
  }

  const sendCode = (channel: OtpChannel) =>
    attempt(async () => {
      const number = internationalNumber(phone, country) ?? phone.trim();
      const body: RequestOtpRequest = { channel, phone: number, captchaToken: captchaToken ?? undefined };
      try {
        await apiFetch("/auth/otp/request", null, { method: "POST", body: JSON.stringify(body) });
      } finally {
        // A Turnstile token works once.
        setCaptchaToken(null);
        setCaptchaRound((n) => n + 1);
      }
      setSentTo(number);
      setCode("");
    }, t("No pudimos enviar el código. Inténtalo de nuevo."));

  const confirm = () =>
    attempt(async () => {
      const body: ChangePhoneRequest = { phone: sentTo!, code: code.trim() };
      const res = await apiFetch<CustomerPhoneResponse>("/customers/me/phone", await getToken(), {
        method: "POST",
        body: JSON.stringify(body),
      });
      setCurrent(res.phone);
      setEditing(false);
      setSentTo(null);
      setPhone("");
      setDone(true);
    }, t("El código no es correcto o ya venció."));

  const cancel = () => {
    setEditing(false);
    setSentTo(null);
    setError(null);
  };

  return (
    <section>
      <h2>{t("Tu teléfono")}</h2>
      <p className="muted">{t("Con él entras a Mensaju y te encuentran las cuentas que te escriben.")}</p>
      {current === undefined ? (
        <p className="muted">{t("Cargando…")}</p>
      ) : (
        <p>
          <strong className="sin-cortar">{current ?? t("Sin teléfono")}</strong>
        </p>
      )}
      {done && <p className="muted">{t("Listo: desde ahora usas este número.")}</p>}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {!editing && current !== undefined && (
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              setEditing(true);
              setDone(false);
            }}
          >
            {current ? t("Cambiar de número") : t("Agregar un número")}
          </button>
        </div>
      )}

      {editing && !sentTo && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (channels[0]) void sendCode(channels[0]);
          }}
        >
          <p className="muted">
            {t(
              "Te enviamos un código al número nuevo. Cuando lo confirmes, el anterior deja de llevar a ti: quien lo tenga después no verá tus conversaciones, que se quedan contigo.",
            )}
          </p>
          <div className="field">
            <label htmlFor="telefono-nuevo">{t("Número nuevo")}</label>
            <div className="telefono">
              <PhoneCountryPicker countries={countries} value={country} onChange={setCountry} />
              <input
                id="telefono-nuevo"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => {
                  const edited = editPhone(phone, e.target.value, country);
                  setPhone(edited.phone);
                  setCountry(edited.country);
                }}
              />
            </div>
          </div>
          {captchaKey && <Captcha key={captchaRound} siteKey={captchaKey} onToken={setCaptchaToken} />}
          {channels.length === 0 && <p className="muted">{t("Ahora no podemos enviar códigos. Inténtalo más tarde.")}</p>}
          <div className="row">
            {channels.map((channel, i) => (
              <button
                key={channel}
                type={i === 0 ? "submit" : "button"}
                className={i === 0 ? "btn primary" : "btn"}
                disabled={busy || !phone.trim() || (Boolean(captchaKey) && !captchaToken)}
                onClick={i === 0 ? undefined : () => void sendCode(channel)}
              >
                {channel === "whatsapp" ? t("Recibir código por WhatsApp") : t("Recibir código por SMS")}
              </button>
            ))}
            <button type="button" className="btn" onClick={cancel}>
              {t("Cancelar")}
            </button>
          </div>
        </form>
      )}

      {editing && sentTo && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void confirm();
          }}
        >
          <div className="field">
            <label htmlFor="codigo-telefono">{t("Código que enviamos a {0}", sentTo)}</label>
            <input
              id="codigo-telefono"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <div className="row">
            <button type="submit" className="btn primary" disabled={busy || !code.trim()}>
              {busy ? t("Confirmando…") : t("Confirmar número")}
            </button>
            <button type="button" className="btn" onClick={() => setSentTo(null)}>
              {t("Usar otro número")}
            </button>
            <button type="button" className="btn" onClick={cancel}>
              {t("Cancelar")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
