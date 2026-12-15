import { required } from "../env.js";

/**
 * Onurix (onurix.com), for SMS. Every request carries the account's id and key as form fields, and it
 * only answers to the IPs registered in its portal ("Seguridad API"): the server's must be there.
 */
const ONURIX = "https://www.onurix.com/api/v1";
const TIMEOUT_MS = 10_000;

/** Codes are made and checked by Onurix; these mean the person got it wrong, not that it failed. */
const WRONG_CODE_ERRORS = new Set([1019, 1020, 1022]);

export class OnurixError extends Error {
  constructor(
    readonly status: number,
    readonly code: number | undefined,
    body: string,
  ) {
    super(`Onurix answered ${status}: ${body}`);
  }
}

async function post(path: string, fields: Record<string, string>): Promise<unknown> {
  const res = await fetch(`${ONURIX}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client: required("ONURIX_CLIENT_ID"), key: required("ONURIX_KEY"), ...fields }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await res.text();
  let answer: unknown;
  try {
    answer = JSON.parse(body);
  } catch {
    answer = undefined;
  }
  const code = (answer as { error?: unknown } | undefined)?.error;
  if (!res.ok || typeof code === "number") {
    throw new OnurixError(res.status, typeof code === "number" ? code : undefined, body);
  }
  return answer;
}

/** Without "+", as Onurix wants it. */
function onurixPhone(phoneE164: string): string {
  return phoneE164.replace(/\D/g, "");
}

export async function sendSms(phoneE164: string, text: string): Promise<void> {
  await post("sms/send", { phone: onurixPhone(phoneE164), sms: text, "is-transactional": "1" });
}

/** The text, length and duration of the code are those of the app made in Onurix's portal. */
export async function sendSmsCode(phoneE164: string): Promise<void> {
  await post("sms/2fa/send", { phone: onurixPhone(phoneE164), "app-name": required("ONURIX_APP_NAME") });
}

/** Onurix lets each code be used once. */
export async function checkSmsCode(phoneE164: string, code: string): Promise<boolean> {
  try {
    await post("2fa/verification-code", {
      phone: onurixPhone(phoneE164),
      "app-name": required("ONURIX_APP_NAME"),
      code,
    });
    return true;
  } catch (err) {
    if (err instanceof OnurixError && err.code !== undefined && WRONG_CODE_ERRORS.has(err.code)) return false;
    throw err;
  }
}
