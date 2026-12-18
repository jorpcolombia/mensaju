import type { Request } from "express";
import { isIP } from "node:net";
import { env } from "../env.js";
import { HttpError } from "./httpError.js";
import { clientIp } from "./httpRateLimit.js";
import { logger } from "./logger.js";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** The site key the browser shows the check with, when the server has one (Cloudflare Turnstile). */
export function captchaSiteKey(): string | undefined {
  return env.turnstileSecretKey && env.turnstileSiteKey ? env.turnstileSiteKey : undefined;
}

/**
 * Fails unless the person passed the robot check, before anything costs us a message (a code by
 * SMS or WhatsApp). Without a Turnstile secret there is no check. A token works once.
 */
export async function assertHuman(req: Request, token: string | undefined): Promise<void> {
  if (!captchaSiteKey()) return;
  if (!token) throw new HttpError(403, "captcha_required");
  const remoteip = publicAddress(clientIp(req));
  let answer: { success?: boolean; "error-codes"?: string[]; hostname?: string };
  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: env.turnstileSecretKey, response: token, remoteip }),
      signal: AbortSignal.timeout(10_000),
    });
    answer = res.ok ? ((await res.json()) as typeof answer) : { "error-codes": [`http_${res.status}`] };
  } catch (err) {
    logger.error({ err }, "Turnstile check failed");
    throw new HttpError(502, "captcha_unavailable");
  }
  if (answer.success !== true) {
    // Cloudflare says why (an expired or reused token, a wrong secret…); without it a refusal can't be explained.
    logger.warn({ errorCodes: answer["error-codes"], hostname: answer.hostname }, "Turnstile refused a token");
    throw new HttpError(403, "captcha_failed");
  }
}

/**
 * The address to tell Cloudflare, only when it can be the visitor's: on a local server it is the
 * machine's own (::1), never the one that solved the check.
 */
function publicAddress(ip: string | undefined): string | undefined {
  const plain = ip?.replace(/^::ffff:/, "");
  if (!plain || !isIP(plain)) return undefined;
  const local = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd]|fe80:)/i;
  return local.test(plain) ? undefined : plain;
}
