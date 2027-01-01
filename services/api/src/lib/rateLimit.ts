import { MAX_UNVERIFIED_MESSAGES_PER_HOUR } from "@messages/shared-types";
import { redis } from "./redis.js";
import { incrWithTtl } from "./counter.js";

const WINDOW_SECONDS = 60 * 60;
const UNAPPROVED_LIMIT = MAX_UNVERIFIED_MESSAGES_PER_HOUR;

function key(scope: string): string {
  return `ratelimit:${scope}`;
}

/**
 * Fixed-window counter. `scope` is "org:<id>" (an organization overall, across all its
 * accounts) or "account:<id>" (an individual account); see rateLimitScope().
 * Returns true if the sender is still under the cap and the message should be
 * allowed; increments the counter as a side effect.
 */
export async function checkAndIncrementRateLimit(scope: string): Promise<boolean> {
  const count = await incrWithTtl(key(scope), WINDOW_SECONDS);
  return count <= UNAPPROVED_LIMIT;
}

/** Gives back a slot taken by checkAndIncrementRateLimit when the send ultimately failed. */
export async function refundRateLimit(scope: string): Promise<void> {
  await redis.decr(key(scope));
}
