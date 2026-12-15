import { randomBytes, randomInt } from "node:crypto";
import { DEFAULT_LANGUAGE, type Language, type WhatsAppLogin } from "@messages/shared-types";
import { env } from "../env.js";
import { HttpError } from "./httpError.js";
import { redis } from "./redis.js";

/**
 * Signing in by writing to Mensaju's WhatsApp: the page shows a code, the person sends it from their
 * phone, Atria tells us who wrote it (`POST /webhooks/atria`) and the page, which keeps asking, gets in.
 * The code is public, so it only says which page is waiting. What gets the session is the `id`, which
 * never leaves the browser that asked for it.
 */
const LINE = "15559115743";
const TTL_SECONDS = 10 * 60;
/** Without vowels, which would make words, nor characters that look alike. */
const ALPHABET = "23456789BCDFGHJKMNPQRSTVWXZ";
const CODE = new RegExp(`\\bMJ[-\\s]?([${ALPHABET}]{6})\\b`, "i");

const MESSAGES: Record<Language, (code: string) => string> = {
  es: (code) =>
    `Quiero entrar a Mensaju con mi código ${code}. (Si alguien te pidió enviar este mensaje, no lo envíes.)`,
  en: (code) =>
    `I want to sign in to Mensaju with my code ${code}. (If someone asked you to send this message, don't.)`,
  pt: (code) =>
    `Quero entrar no Mensaju com meu código ${code}. (Se alguém pediu para você enviar esta mensagem, não envie.)`,
};
const REPLIES: Record<Language, { ok: string; expired: string }> = {
  es: {
    ok: "Listo. Vuelve a la página de Mensaju: ya puedes ver tus mensajes.",
    expired: "Ese código ya venció. Vuelve a la página de Mensaju y pide uno nuevo.",
  },
  en: {
    ok: "Done. Go back to the Mensaju page: you can see your messages now.",
    expired: "That code has expired. Go back to the Mensaju page and ask for a new one.",
  },
  pt: {
    ok: "Pronto. Volte para a página do Mensaju: você já pode ver suas mensagens.",
    expired: "Esse código já venceu. Volte para a página do Mensaju e peça um novo.",
  },
};

interface Login {
  language: Language;
  /** Who sent the code. */
  phone?: string;
}

const codeKey = (code: string) => `whatsapp-login:code:${code}`;
const loginKey = (id: string) => `whatsapp-login:id:${id}`;

/** Only where Atria can tell us what the line receives. */
export const whatsAppLoginEnabled = () => Boolean(env.atriaWebhookSecret);

export async function startWhatsAppLogin(language: Language = DEFAULT_LANGUAGE): Promise<WhatsAppLogin> {
  if (!whatsAppLoginEnabled()) throw new HttpError(400, "channel_not_available");
  const id = randomBytes(32).toString("base64url");
  const code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const login: Login = { language };
  await redis.set(loginKey(id), JSON.stringify(login), "EX", TTL_SECONDS);
  await redis.set(codeKey(code), id, "EX", TTL_SECONDS);
  const shown = `MJ-${code}`;
  return {
    id,
    code: shown,
    url: `https://wa.me/${LINE}?text=${encodeURIComponent(MESSAGES[language](shown))}`,
    expiresAt: new Date(Date.now() + TTL_SECONDS * 1000).toISOString(),
  };
}

async function find(id: string): Promise<Login> {
  const login = await redis.get(loginKey(id));
  if (!login) throw new HttpError(410, "login_expired");
  return JSON.parse(login) as Login;
}

export async function isWhatsAppLoginReady(id: string): Promise<boolean> {
  return Boolean((await find(id)).phone);
}

/** The phone the code was written from. It works once. */
export async function takeWhatsAppLogin(id: string): Promise<string> {
  if (!(await find(id)).phone) throw new HttpError(409, "login_not_ready");
  const taken = await redis.getdel(loginKey(id));
  if (!taken) throw new HttpError(410, "login_expired");
  return (JSON.parse(taken) as Login).phone!;
}

/**
 * A message the line received. `handled` is false for those that are not about signing in, which are
 * for someone else to answer.
 */
export async function receiveWhatsAppMessage(
  contactId: string,
  text: string,
): Promise<{ handled: boolean; reply?: string }> {
  const code = CODE.exec(text)?.[1]?.toUpperCase();
  if (!code) return { handled: false };
  const id = await redis.getdel(codeKey(code));
  const stored = id && (await redis.get(loginKey(id)));
  if (!stored) return { handled: true, reply: REPLIES[languageOf(text)].expired };
  const { language } = JSON.parse(stored) as Login;
  const login: Login = { language, phone: phoneOfContact(contactId) };
  await redis.set(loginKey(id), JSON.stringify(login), "EX", TTL_SECONDS);
  return { handled: true, reply: REPLIES[language].ok };
}

/** The code no longer says it, so it comes from how our message starts. */
function languageOf(text: string): Language {
  return /^\s*I want/i.test(text) ? "en" : /^\s*Quero/i.test(text) ? "pt" : DEFAULT_LANGUAGE;
}

/**
 * WhatsApp keeps some numbers as they were before their country changed them: with a 1 after Mexico's
 * code, and without the 9 that Brazilian mobiles have now.
 */
export function phoneOfContact(contactId: string): string {
  const digits = contactId
    .replace(/\D/g, "")
    .replace(/^521(\d{10})$/, "52$1")
    .replace(/^55(\d{2})([6-9]\d{7})$/, (_all, area, number) => `55${area}9${number}`);
  return `+${digits}`;
}
