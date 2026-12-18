import { Conversation, Message, type ConversationDoc } from "@messages/db";
import {
  MAX_DAILY_REQUESTS_PER_CUSTOMER,
  MAX_REQUEST_MESSAGES,
  PLAN_TIME_ZONE,
  type ConversationChangedEvent,
} from "@messages/shared-types";
import type { HydratedDocument, Types } from "mongoose";
import { notificationsChannelName, publish } from "./ably.js";
import { HttpError } from "./httpError.js";
import { redis } from "./redis.js";
import { emitWebhookEvent } from "./webhooks.js";

// When a team writes first to someone, the conversation is a message request: the person sees it
// apart, and the team may send only a few messages until they accept it, by writing back or
// pressing Accept. They can also block the account, which keeps it from writing to them at all.

type Thread = HydratedDocument<ConversationDoc>;

/** Throws unless the account's team may write in this conversation now. */
export async function assertTeamMayWrite(conversation: Pick<ConversationDoc, "blockedAt" | "requestedAt"> & { _id: Types.ObjectId }): Promise<void> {
  if (conversation.blockedAt) throw new HttpError(403, "blocked_by_customer");
  if (conversation.requestedAt) {
    // Deleted ones count too, or deleting would let a team write without end.
    const sent = await Message.countDocuments({ conversationId: conversation._id, senderType: "agent" });
    if (sent >= MAX_REQUEST_MESSAGES) throw new HttpError(409, "request_pending");
  }
}

// One person gets new requests from at most a couple of accounts a day, so no one can be flooded
// by companies they never heard of. The set holds the accounts, so a retry counts once.
export const COUNT_REQUEST = `
-- requests to one customer
if redis.call('SISMEMBER', KEYS[1], ARGV[2]) == 1 then return 'ok' end
if redis.call('SCARD', KEYS[1]) >= tonumber(ARGV[1]) then return 'full' end
redis.call('SADD', KEYS[1], ARGV[2])
redis.call('EXPIRE', KEYS[1], 172800)
return 'new'
`;

/**
 * Counts a request the account is about to start with the customer, or throws `429
 * customer_requests_exceeded`. Returns how to give it back if the request is not made after all.
 */
export async function reserveRequest(customerId: string, accountId: string): Promise<() => Promise<void>> {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: PLAN_TIME_ZONE });
  const key = `requests:${customerId}:${today}`;
  const result = await redis.eval(COUNT_REQUEST, 1, key, String(MAX_DAILY_REQUESTS_PER_CUSTOMER), accountId);
  if (result === "full") throw new HttpError(429, "customer_requests_exceeded");
  return async () => {
    if (result === "new") await redis.srem(key, accountId).catch(() => {});
  };
}

/** Throws when the customer blocked the account, which they have to undo before writing to it. */
export function assertCustomerMayWrite(conversation: Pick<ConversationDoc, "blockedAt">): void {
  if (conversation.blockedAt) throw new HttpError(409, "account_blocked_by_you");
}

/** Accepts a pending request in the document; whoever saves it next stores the change. Returns whether it was one. */
export function markAccepted(conversation: Thread): boolean {
  if (!conversation.requestedAt) return false;
  conversation.requestedAt = undefined;
  conversation.acceptedAt = new Date();
  return true;
}

/** Tells the team's inboxes, and the account's server, that the conversation changed. */
async function announce(conversation: Thread, type: "conversation.accepted" | "conversation.blocked" | "conversation.unblocked") {
  const event: ConversationChangedEvent = {
    conversationId: String(conversation._id),
    accountId: String(conversation.accountId),
  };
  await Promise.allSettled([
    publish(notificationsChannelName(conversation, "agent"), "conversation.updated", event),
    emitWebhookEvent(conversation.accountId, type, {
      conversationId: String(conversation._id),
      customerId: String(conversation.customerId),
    }),
  ]);
}

export const announceAccepted = (conversation: Thread) => announce(conversation, "conversation.accepted");

export async function acceptRequest(conversation: Thread): Promise<void> {
  if (!markAccepted(conversation)) return;
  await conversation.save();
  await announceAccepted(conversation);
}

export async function setBlocked(conversation: Thread, blocked: boolean): Promise<void> {
  if (Boolean(conversation.blockedAt) === blocked) return;
  const updated = await Conversation.findOneAndUpdate(
    { _id: conversation._id },
    blocked ? { $set: { blockedAt: new Date() } } : { $unset: { blockedAt: 1 } },
    { new: true },
  );
  conversation.blockedAt = updated?.blockedAt;
  await announce(conversation, blocked ? "conversation.blocked" : "conversation.unblocked");
}
