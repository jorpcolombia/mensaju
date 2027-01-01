import type { Language, OtpChannel } from "@messages/shared-types";
import { env } from "../../env.js";
import { HttpError } from "../httpError.js";
import { isReviewPhone } from "../reviewAccess.js";
import { clearOtpAttempts, takeOtpAttempt, takeOtpSend } from "../otpAttempts.js";
import { smsOtpProvider } from "./smsProvider.js";
import { whatsAppOtpProvider } from "./whatsappProvider.js";
import { logger } from "../logger.js";

const OTP_PROVIDERS = { sms: smsOtpProvider, whatsapp: whatsAppOtpProvider };

/** The ones with credentials. The others would fail, also when checking a code. */
export function otpChannels(): OtpChannel[] {
  const channels: OtpChannel[] = [];
  if (env.atriaClientId && env.atriaClientSecret) channels.push("whatsapp");
  if (env.onurixClientId && env.onurixKey && env.onurixAppName) channels.push("sms");
  return channels;
}

export async function sendOtp(channel: OtpChannel, phoneE164: string, language?: Language): Promise<void> {
  if (!otpChannels().includes(channel)) throw new HttpError(400, "channel_not_available");
  // Its code is fixed, and the number is nobody's.
  if (isReviewPhone(phoneE164)) return;
  if (!(await takeOtpSend(phoneE164))) throw new HttpError(429, "too_many_attempts");
  try {
    await OTP_PROVIDERS[channel].sendCode(phoneE164, language);
  } catch (err) {
    logger.error({ err }, "OTP send failed");
    throw new HttpError(502, "otp_send_failed");
  }
}

/** Fails unless the code is the one sent to the phone, by any of the channels. It works once. */
export async function checkOtp(phoneE164: string, code: string): Promise<void> {
  if (!(await takeOtpAttempt(phoneE164))) throw new HttpError(429, "too_many_attempts");
  for (const channel of otpChannels()) {
    if (await OTP_PROVIDERS[channel].verifyCode(phoneE164, code)) return clearOtpAttempts(phoneE164);
  }
  throw new HttpError(401, "invalid_code");
}
