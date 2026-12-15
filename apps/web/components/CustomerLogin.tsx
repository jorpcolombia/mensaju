"use client";

import type { Text } from "../lib/i18n";
import { SignInButton, useAuth, useClerk, useReverification, useUser } from "@clerk/nextjs";
import type {
  AuthMethodsResponse,
  ClerkSignInRequest,
  ClerkSignInResponse,
  OtpChannel,
  RequestOtpRequest,
  VerifyOtpRequest,
  VerifyOtpResponse,
  WhatsAppLogin,
} from "@messages/shared-types";
import { useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "../lib/api";
import { saveCustomerSession } from "../lib/customerAuth";
import { friendlyError } from "../lib/errors";
import { useT } from "./I18n";
import { LegalNotice } from "./LegalNotice";
import { WhatsAppWait } from "./WhatsAppWait";

/** Clerk also sends codes, by SMS, but only to add a phone to someone who signed in with it. */
type CodeSender = OtpChannel | "clerk";
const SENDERS: Record<CodeSender, Text> = {
  whatsapp: "WhatsApp",
  sms: "Mensaje de texto",
  clerk: "Mensaje de texto",
};

/** Set when the person asks to sign in, which may take them to Google and back to this page. */
const ENTERING = "mensaju.entering";

/** The sign-in by WhatsApp under way: a phone may unload this page while the person is there. */
const WAITING = "mensaju.whatsapp";
type Waiting = { login: WhatsAppLogin; after: "start" | "phone" };

/** "phone": signed in to Clerk for the first time, so they still have to give their phone. */
type Step =
  | { name: "start" | "phone" }
  | { name: "code"; phone: string; by: CodeSender; after: "start" | "phone" }
  | ({ name: "whatsapp" } & Waiting);

/**
 * Signs a customer in, with Clerk or, where the server can send codes, with their phone alone.
 * `children` introduces the first step.
 */
export function CustomerLogin({ children, onDone }: { children: ReactNode; onDone: () => void }) {
  const t = useT();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const clerk = useClerk();
  // Clerk asks who they are again before changing a user who signed in a while ago.
  const addPhone = useReverification((phoneNumber: string) =>
    user!.createPhoneNumber({ phoneNumber }),
  );
  const [channels, setChannels] = useState<OtpChannel[]>([]);
  const [whatsappLogin, setWhatsappLogin] = useState(false);
  const [chosen, setChosen] = useState<CodeSender | null>(null);
  const [step, setStep] = useState<Step>({ name: "start" });
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<AuthMethodsResponse>("/auth/methods", null).then(
      (methods) => {
        setChannels(methods.otpChannels);
        setWhatsappLogin(methods.whatsappLogin);
      },
      // Clerk is still there.
      () => {},
    );
    const saved = sessionStorage.getItem(WAITING);
    const waiting = saved && (JSON.parse(saved) as Waiting);
    if (waiting && new Date(waiting.login.expiresAt) > new Date())
      setStep({ name: "whatsapp", ...waiting });
  }, []);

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

  /** `proof` is a phone and the code we sent to it, for someone who has none in Clerk. */
  async function enterWithClerk(proof: ClerkSignInRequest = {}) {
    try {
      const res = await apiFetch<ClerkSignInResponse>("/auth/clerk", await getToken(), {
        method: "POST",
        body: JSON.stringify(proof),
      });
      saveCustomerSession({ token: res.token, customerId: res.customer.id, clerk: true });
      onDone();
    } catch (err) {
      if (!String(err).includes("phone_required")) throw err;
      setStep({ name: "phone" });
    }
  }
  const enter = () => attempt(() => enterWithClerk(), t("No pudimos entrar. Inténtalo de nuevo."));

  useEffect(() => {
    if (!isSignedIn || !user || !sessionStorage.getItem(ENTERING)) return;
    sessionStorage.removeItem(ENTERING);
    void enter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, user?.id]);

  /** One that was added before and never verified is still in their user. */
  const ownPhone = (number: string) => user?.phoneNumbers.find((p) => p.phoneNumber === number);

  const senders: CodeSender[] =
    step.name === "phone" && !channels.includes("sms") ? [...channels, "clerk"] : channels;
  const sender = senders.find((s) => s === chosen) ?? senders[0] ?? "clerk";

  const sendCode = () =>
    attempt(async () => {
      const digits = phone.replace(/\D/g, "");
      // Most numbers have 10 digits before adding the country, which is easy to forget.
      if (!phone.trim().startsWith("+") && digits.length <= 10)
        throw new Error("missing_country_code");
      const number = `+${digits}`;
      const after = step.name === "phone" ? "phone" : "start";
      if (sender === "clerk") {
        const added = ownPhone(number) ?? (await addPhone(number));
        await added.prepareVerification();
        await user!.reload();
        setStep({ name: "code", phone: number, by: "clerk", after });
      } else {
        const body: RequestOtpRequest = { channel: sender, phone: number };
        await apiFetch("/auth/otp/request", null, { method: "POST", body: JSON.stringify(body) });
        setStep({ name: "code", phone: number, by: sender, after });
      }
    }, t("No pudimos enviar el código. Revisa el número e inténtalo de nuevo."));

  async function enterWithPhone(proof: VerifyOtpRequest) {
    const res = await apiFetch<VerifyOtpResponse>("/auth/otp/verify", null, {
      method: "POST",
      body: JSON.stringify(proof),
    });
    saveCustomerSession({ token: res.token, customerId: res.customer.id });
    onDone();
  }

  const startWhatsApp = () =>
    attempt(async () => {
      const login = await apiFetch<WhatsAppLogin>("/auth/whatsapp/start", null, { method: "POST" });
      const waiting: Waiting = { login, after: step.name === "phone" ? "phone" : "start" };
      sessionStorage.setItem(WAITING, JSON.stringify(waiting));
      setStep({ name: "whatsapp", ...waiting });
    }, t("No pudimos crear el código. Inténtalo de nuevo."));

  const leaveWhatsApp = (after: Waiting["after"]) => {
    sessionStorage.removeItem(WAITING);
    setStep({ name: after });
  };

  const finishWhatsApp = ({ login, after }: Waiting) =>
    attempt(async () => {
      const proof = { whatsappLoginId: login.id };
      try {
        await (after === "phone" ? enterWithClerk(proof) : enterWithPhone(proof));
        sessionStorage.removeItem(WAITING);
      } catch (err) {
        leaveWhatsApp(after);
        throw err;
      }
    }, t("No pudimos entrar. Inténtalo de nuevo."));

  const verifyCode = () =>
    attempt(async () => {
      if (step.name !== "code") return;
      if (step.by === "clerk") {
        // Entering can fail after the code was accepted; it is not asked for twice.
        if (ownPhone(step.phone)?.verification.status !== "verified") {
          await ownPhone(step.phone)!.attemptVerification({ code: code.trim() });
          await user!.reload();
        }
        return enterWithClerk();
      }
      const body: VerifyOtpRequest = { phone: step.phone, code: code.trim() };
      await (step.after === "phone" ? enterWithClerk(body) : enterWithPhone(body));
    }, t("El código no es correcto o ya venció."));

  const whatsAppButton = whatsappLogin && (
    <button type="button" className="btn" disabled={busy} onClick={() => void startWhatsApp()}>
      {t("Entrar escribiendo por WhatsApp")}
    </button>
  );

  const phoneForm = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void sendCode();
      }}
    >
      <label className="field">
        <span>{t("Número de teléfono")}</span>
        <input
          type="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          aria-describedby="ayuda-telefono"
        />
        <small id="ayuda-telefono">
          {t("Con el indicativo del país, por ejemplo +57 300 123 4567")}
        </small>
      </label>
      {senders.length > 1 && (
        <fieldset className="opciones">
          <legend>{t("Recibir el código por")}</legend>
          {senders.map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="channel"
                value={value}
                checked={sender === value}
                onChange={() => setChosen(value)}
              />
              {t(SENDERS[value])}
            </label>
          ))}
        </fieldset>
      )}
      <button
        className={step.name === "phone" ? "btn primary" : "btn"}
        disabled={busy || !phone.trim()}
      >
        {busy
          ? t("Enviando…")
          : senders.length === 1 && sender === "whatsapp"
            ? t("Enviar código por WhatsApp")
            : t("Enviar código")}
      </button>
    </form>
  );

  return (
    <>
      {step.name === "start" && (
        <>
          {children}
          <div className="pila">
            {!isLoaded ? (
              <button className="btn primary" disabled>
                {t("Cargando…")}
              </button>
            ) : isSignedIn ? (
              <>
                <button className="btn primary" disabled={busy} onClick={() => void enter()}>
                  {busy
                    ? t("Entrando…")
                    : t(
                        "Continuar como {0}",
                        user?.fullName || user?.primaryEmailAddress?.emailAddress || "tu usuario",
                      )}
                </button>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => void clerk.signOut({ redirectUrl: window.location.href })}
                >
                  {t("Entrar con otro usuario")}
                </button>
              </>
            ) : (
              <SignInButton mode="modal">
                <button
                  className="btn primary"
                  onClick={() => sessionStorage.setItem(ENTERING, "1")}
                >
                  {t("Entrar con Google o correo")}
                </button>
              </SignInButton>
            )}
            {whatsAppButton}
          </div>
          {channels.length > 0 && (
            <>
              <p className="o-bien">{t("o solo con tu teléfono")}</p>
              {phoneForm}
            </>
          )}
          <LegalNotice />
        </>
      )}
      {step.name === "phone" && (
        <>
          <h1>{t("Confirma tu teléfono")}</h1>
          <p className="muted">
            {t(
              "Solo lo pedimos esta vez. Así encuentras lo que las organizaciones te escriben a tu número.",
            )}
          </p>
          {whatsAppButton && (
            <>
              <div className="pila">{whatsAppButton}</div>
              <p className="o-bien">{t("o recibe un código")}</p>
            </>
          )}
          {phoneForm}
        </>
      )}
      {step.name === "whatsapp" && isLoaded && (
        <WhatsAppWait
          login={step.login}
          entering={busy}
          onReady={() => void finishWhatsApp(step)}
          onExpired={() => {
            leaveWhatsApp(step.after);
            setError(t("El código ya venció. Pide uno nuevo."));
          }}
          onCancel={() => {
            leaveWhatsApp(step.after);
            setError(null);
          }}
        />
      )}
      {step.name === "code" && (
        <>
          <h1>{t("Escribe el código")}</h1>
          <p className="muted">
            {t(
              "Lo enviamos a {0} por {1}.",
              step.phone,
              step.by === "whatsapp" ? "WhatsApp" : t("mensaje de texto"),
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void verifyCode();
            }}
          >
            <label className="field">
              <span>{t("Código")}</span>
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
              {busy ? t("Entrando…") : t("Entrar")}
            </button>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setStep({ name: step.after });
                setCode("");
                setError(null);
              }}
            >
              {t("Usar otro número")}
            </button>
          </form>
        </>
      )}
      {error && (
        <p className="alert" role="alert" style={{ marginTop: 20 }}>
          {error}
        </p>
      )}
    </>
  );
}
