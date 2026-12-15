import { randomInt } from "node:crypto";
import { DEFAULT_LANGUAGE, type Language } from "@messages/shared-types";
import { required } from "../../env.js";
import { redis } from "../redis.js";

/** What the message says; Atria and WhatsApp don't enforce it. */
const CODE_TTL_SECONDS = 10 * 60;

const ATRIA = "https://backend.tryatria.ai/api_external";
const TIMEOUT_MS = 10_000;
const TOKEN_KEY = "atria:token";

/** "codigo_verificacion", approved by Meta: the same message, with one id per language. */
const TEMPLATES: Record<Language, string> = {
  es: "1585295986773161",
  en: "1303637441967487",
  pt: "2215545785837214",
};

function otpKey(phoneE164: string): string {
  return `otp:whatsapp:${phoneE164}`;
}

function post(path: string, body: object, token?: string): Promise<Response> {
  return fetch(`${ATRIA}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** Lasts an hour, and is shared by every copy of the server. */
async function newToken(): Promise<string> {
  const res = await post("oauth/token", {
    grant_type: "password",
    client_id: required("ATRIA_CLIENT_ID"),
    client_secret: required("ATRIA_CLIENT_SECRET"),
    permanent: false,
  });
  if (!res.ok) throw new Error(`Atria sign-in failed: ${res.status} ${await res.text()}`);
  const { access_token: token, expires_in: seconds } = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };
  // Replaced a little before it ends.
  if (seconds > 120) await redis.set(TOKEN_KEY, token, "EX", seconds - 60);
  return token;
}

/**
 * Atria answers `{"result":"ok"}` or, since December 2026, `{"result":"<the message as sent>"}`;
 * failures carry `error`, or a `result` that starts with "Error".
 */
function tookIt(answer: string): boolean {
  let body: unknown;
  try {
    body = JSON.parse(answer);
  } catch {
    return false;
  }
  if (typeof body !== "object" || body === null || "error" in body) return false;
  const { result } = body as { result?: unknown };
  return typeof result === "string" && result.trim() !== "" && !/^\W*error\b/i.test(result);
}

/**
 * Mensaju's WhatsApp line, through Atria. It only delivers the message and knows nothing of codes:
 * they are made, kept for a few minutes and checked here.
 */
export interface WhatsAppOtpProvider {
  sendCode(phoneE164: string, language?: Language): Promise<void>;
  verifyCode(phoneE164: string, code: string): Promise<boolean>;
}

class AtriaWhatsAppOtpProvider implements WhatsAppOtpProvider {
  async sendCode(phoneE164: string, language: Language = DEFAULT_LANGUAGE): Promise<void> {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await redis.set(otpKey(phoneE164), code, "EX", CODE_TTL_SECONDS);

    const message = {
      contactid: phoneE164.replace(/\D/g, ""),
      templateid: TEMPLATES[language],
      fields: { "1": code },
    };
    const send = (token: string) => post("mensaju/send_template/", message, token);
    const known = await redis.get(TOKEN_KEY);
    let res = await send(known ?? (await newToken()));
    // Revoked before its time.
    if (known && res.status === 401) res = await send(await newToken());

    // Atria took it, which is not that it arrived.
    const answer = await res.text();
    if (!res.ok || !tookIt(answer)) throw new Error(`WhatsApp OTP send failed: ${res.status} ${answer}`);
  }

  async verifyCode(phoneE164: string, code: string): Promise<boolean> {
    const key = otpKey(phoneE164);
    if ((await redis.get(key)) !== code) return false;
    // Only one request gets to use it.
    return (await redis.del(key)) === 1;
  }
}

export const whatsAppOtpProvider: WhatsAppOtpProvider = new AtriaWhatsAppOtpProvider();
