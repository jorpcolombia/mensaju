import { redis } from "./redis.js";
import { incrWithTtl } from "./counter.js";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 15 * 60;

function key(phoneE164: string): string {
  return `otp:failed:${phoneE164}`;
}

/**
 * Counts a code about to be checked. False once a number had too many wrong ones, which blocks guessing
 * a 6-digit code. Counted before checking, or many guesses at once would all get through.
 */
export async function takeOtpAttempt(phoneE164: string): Promise<boolean> {
  return (await incrWithTtl(key(phoneE164), LOCKOUT_SECONDS)) <= MAX_FAILED_ATTEMPTS;
}

export async function clearOtpAttempts(phoneE164: string): Promise<void> {
  await redis.del(key(phoneE164));
}

const MAX_CODES_PER_HOUR = 5;

/** Counts a code about to be sent. False once a number got too many: each one costs money and bothers its owner. */
export async function takeOtpSend(phoneE164: string): Promise<boolean> {
  return (await incrWithTtl(`otp:sent:${phoneE164}`, 60 * 60)) <= MAX_CODES_PER_HOUR;
}
