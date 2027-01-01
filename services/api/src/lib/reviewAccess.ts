import { createHash, timingSafeEqual } from "node:crypto";
import type { PhoneProof } from "@messages/shared-types";
import { env } from "../env.js";
import { HttpError } from "./httpError.js";
import { normalizeIdentifier } from "./identity.js";
import { clearOtpAttempts, takeOtpAttempt } from "./otpAttempts.js";

/** Numbers kept for fiction in North America (555-0100 to 555-0199): nobody's, so no real person's account can open. */
const FICTITIOUS = /^\+1[2-9]\d{2}55501\d{2}$/;

/**
 * The sign-in for who reviews the apps at Google and Apple, who can't receive our codes: one made-up
 * phone with a fixed code (`REVIEW_PHONE`, `REVIEW_CODE`). Off unless both are set and well formed.
 */
function reviewAccess(): { phone: string; code: string } | null {
  const { reviewPhone: phone, reviewCode: code } = env;
  return phone && code && FICTITIOUS.test(phone) && /^\d{6}$/.test(code) ? { phone, code } : null;
}

/** True for the reviewers' number, to which no message is ever sent. */
export function isReviewPhone(phoneE164: string): boolean {
  return reviewAccess()?.phone === phoneE164;
}

const digest = (text: string) => createHash("sha256").update(text).digest();

/**
 * The reviewers' phone when the proof is theirs, null when it is anyone else's. Fails with a wrong code, and
 * after too many, like any other. Only for signing in (`POST /auth/otp/verify`): `provenPhone` doesn't know this
 * code, so it can't move the number to another person or tie it to a Clerk user.
 */
export async function takeReviewSignIn(proof: PhoneProof): Promise<string | null> {
  const access = reviewAccess();
  if (!access || !proof.phone || proof.whatsappLoginId) return null;
  if (normalizeIdentifier("phone", proof.phone) !== access.phone) return null;
  if (!(await takeOtpAttempt(access.phone))) throw new HttpError(429, "too_many_attempts");
  if (!timingSafeEqual(digest(proof.code ?? ""), digest(access.code))) throw new HttpError(401, "invalid_code");
  await clearOtpAttempts(access.phone);
  return access.phone;
}
