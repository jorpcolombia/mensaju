import type { Request } from "express";
import { env } from "../env.js";
import { HttpError } from "./httpError.js";
import { clientIp } from "./httpRateLimit.js";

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
  const remoteip = clientIp(req);
  let success: boolean;
  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: env.turnstileSecretKey, response: token, remoteip }),
      signal: AbortSignal.timeout(10_000),
    });
    success = res.ok && ((await res.json()) as { success?: boolean }).success === true;
  } catch (err) {
    console.error("Turnstile check failed", err);
    throw new HttpError(502, "captcha_unavailable");
  }
  if (!success) throw new HttpError(403, "captcha_failed");
}
