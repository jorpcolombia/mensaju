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
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, apiFetch } from "../lib/api";
import { Captcha } from "./Captcha";
import { saveCustomerSession } from "../lib/customerAuth";
import { signInWithTicket } from "../lib/clerkTicket";
import { friendlyError } from "../lib/errors";
import { editPhone, guessPhoneCountry, internationalNumber, phoneCountries } from "../lib/phoneCountries";
import { PhoneCountryPicker } from "./PhoneCountryPicker";
import { ChatIcon, PhoneIcon } from "./Icons";
import { useT } from "./I18n";
import { LegalNotice } from "./LegalNotice";
import { WhatsAppWait } from "./WhatsAppWait";

/** Clerk also sends codes, by SMS, but only to add a phone to someone who signed in with it. */
type CodeSender = OtpChannel | "clerk";
const SEND_BY: Record<CodeSender, Text> = {
  whatsapp: "Recibir código por WhatsApp",
  sms: "Recibir código por SMS",
  clerk: "Recibir código por SMS",
};

/** How long before another code can be asked for, so a slow one is not replaced at once. */
const RESEND_AFTER_S = 30;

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
 * `children` introduces the first step. With `confirmPhone`, someone signed in to Clerk starts by
 * giving their phone.
 */
export function CustomerLogin({
  children,
  onDone,
  confirmPhone,
}: {
  children: ReactNode;
  onDone: () => void;
  confirmPhone?: boolean;
}) {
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
  // The robot check before we send a code, when the server asks for one; a token works once.
  const [captchaKey, setCaptchaKey] = useState<string | undefined>();
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaRound, setCaptchaRound] = useState(0);
  const [step, setStep] = useState<Step>({ name: confirmPhone ? "phone" : "start" });
  const [country, setCountry] = useState("CO");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState<CodeSender | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const countries = useMemo(() => phoneCountries(t), [t]);

  useEffect(() => {
    setCountry(guessPhoneCountry());
    apiFetch<AuthMethodsResponse>("/auth/methods", null).then(
      (methods) => {
        setChannels(methods.otpChannels);
        setWhatsappLogin(methods.whatsappLogin);
        setCaptchaKey(methods.captchaSiteKey);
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
      if (!(err instanceof ApiError && err.code === "phone_required")) throw err;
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

  // Counts down to when another code may be asked for.
  const waitToResend = Math.max(0, Math.ceil((sentAt + RESEND_AFTER_S * 1000 - now) / 1000));
  useEffect(() => {
    if (step.name !== "code" || !waitToResend) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step.name, waitToResend > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendCode = (sender: CodeSender) =>
    attempt(async () => {
      const number = internationalNumber(phone, country);
      if (!number) throw new Error("missing_country_code");
      const after = step.name === "code" ? step.after : step.name === "phone" ? "phone" : "start";
      setSending(sender);
      setSentAt(Date.now());
      setNow(Date.now());
      if (sender === "clerk") {
        const added = ownPhone(number) ?? (await addPhone(number));
        await added.prepareVerification();
        await user!.reload();
        setStep({ name: "code", phone: number, by: "clerk", after });
      } else {
        const body: RequestOtpRequest = { channel: sender, phone: number, captchaToken: captchaToken ?? undefined };
        try {
          await apiFetch("/auth/otp/request", null, { method: "POST", body: JSON.stringify(body) });
        } finally {
          // Used or not, the token is spent: the next code needs a new check.
          setCaptchaToken(null);
          setCaptchaRound((round) => round + 1);
        }
        setStep({ name: "code", phone: number, by: sender, after });
      }
    }, t("No pudimos enviar el código. Revisa el número e inténtalo de nuevo.")).finally(() =>
      setSending(null),
    );

  /** Whether a code can go out by this way now: ours need the robot check passed first. */
  const checked = (sender: CodeSender) => sender === "clerk" || !captchaKey || Boolean(captchaToken);
  const captcha = captchaKey && (
    <Captcha key={captchaRound} siteKey={captchaKey} onToken={setCaptchaToken} />
  );

  async function enterWithPhone(proof: VerifyOtpRequest) {
    const res = await apiFetch<VerifyOtpResponse>("/auth/otp/verify", null, {
      method: "POST",
      body: JSON.stringify(proof),
    });
    // The same session as everyone else's, so a person and a team enter the same way; without the
    // ticket, or if Clerk refuses it, they go on with the customer session alone.
    const withClerk = res.signInTicket ? await signInWithTicket(clerk, res.signInTicket) : false;
    saveCustomerSession({ token: res.token, customerId: res.customer.id, clerk: withClerk || undefined });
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

  const whatsAppOption = whatsappLogin && (
    <p className="acceso-alterno">
      {t("¿Prefieres no esperar un código?")}{" "}
      <button type="button" className="link-btn" disabled={busy} onClick={() => void startWhatsApp()}>
        {t("Entra escribiendo por WhatsApp")}
      </button>
    </p>
  );

  const phoneForm = (
    <form
      className="acceso-telefono"
      onSubmit={(e) => {
        e.preventDefault();
        // Enter while a code is on its way would send the same one-use token again, which Cloudflare refuses.
        if (!busy && senders[0] && checked(senders[0])) void sendCode(senders[0]);
      }}
    >
      <div className="field">
        <label htmlFor="telefono">{t("Tu número de celular")}</label>
        <div className="telefono">
          <PhoneCountryPicker countries={countries} value={country} onChange={setCountry} />
          <input
            id="telefono"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder={country === "CO" ? "300 123 4567" : undefined}
            value={phone}
            onChange={(e) => {
              const edited = editPhone(phone, e.target.value, country);
              setPhone(edited.phone);
              setCountry(edited.country);
            }}
          />
        </div>
      </div>
      {senders.some((by) => by !== "clerk") && captcha}
      {senders.map((by, i) => (
        <button
          key={by}
          type={i === 0 ? "submit" : "button"}
          className={i === 0 ? "btn primary grande" : "btn grande"}
          disabled={busy || !phone.trim() || !checked(by)}
          onClick={i === 0 ? undefined : () => void sendCode(by)}
        >
          {by === "whatsapp" ? <ChatIcon /> : <PhoneIcon />}
          {sending === by ? t("Enviando…") : t(SEND_BY[by])}
        </button>
      ))}
    </form>
  );

  return (
    <>
      {step.name === "start" && (
        <>
          {children}
          {isLoaded && isSignedIn && (
            <div className="acceso-cuenta">
              <button className="btn primary grande" disabled={busy} onClick={() => void enter()}>
                {busy && !sending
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
            </div>
          )}
          {channels.length > 0 && (
            <>
              {isSignedIn && <p className="o-bien">{t("o con tu número de celular")}</p>}
              {phoneForm}
            </>
          )}
          {whatsAppOption}
          {!isSignedIn && (
            <>
              {channels.length > 0 && <p className="o-bien">{t("o si lo prefieres")}</p>}
              <div className="acceso-cuenta">
                <SignInButton mode="modal">
                  <button
                    className={channels.length > 0 ? "btn grande" : "btn primary grande"}
                    disabled={!isLoaded}
                    onClick={() => sessionStorage.setItem(ENTERING, "1")}
                  >
                    {isLoaded ? t("Entrar con Google o correo") : t("Cargando…")}
                  </button>
                </SignInButton>
              </div>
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
          {phoneForm}
          {whatsAppOption}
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
            {t.rich(
              "Te lo enviamos por {0} al {1}.",
              step.by === "whatsapp" ? "WhatsApp" : t("mensaje de texto"),
              <strong className="sin-cortar">{step.phone}</strong>,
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
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </label>
            <button className="btn primary grande" disabled={busy || !code}>
              {busy && !sending ? t("Entrando…") : t("Entrar")}
            </button>
          </form>
          <p className="acceso-alterno">
            {t("¿No te llegó?")}{" "}
            {waitToResend > 0 ? (
              t("Puedes pedir otro en {0} segundos.", waitToResend)
            ) : (
              <button
                type="button"
                className="link-btn"
                disabled={busy || !checked(step.by)}
                onClick={() => {
                  setCode("");
                  void sendCode(step.by);
                }}
              >
                {sending ? t("Enviando…") : t("Enviar otro código")}
              </button>
            )}
          </p>
          {waitToResend === 0 && step.by !== "clerk" && captcha}
          <p className="acceso-alterno">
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
          </p>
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
