import { Conversation, Message, type ConversationDoc } from "@messages/db";
import { MAX_REQUEST_MESSAGES, type ConversationChangedEvent } from "@messages/shared-types";
import type { HydratedDocument } from "mongoose";
import { notificationsChannelName, publish } from "./ably.js";
import { HttpError } from "./httpError.js";
import { emitWebhookEvent } from "./webhooks.js";

// When a team writes first to someone, the conversation is a message request: the person sees it
// apart, and the team may send only a few messages until they accept it, by writing back or
// pressing Accept. They can also block the account, which keeps it from writing to them at all.

type Thread = HydratedDocument<ConversationDoc>;

/** Throws unless the account's team may write in this conversation now. */
export async function assertTeamMayWrite(conversation: Pick<ConversationDoc, "blockedAt" | "requestedAt"> & { _id: unknown }): Promise<void> {
  if (conversation.blockedAt) throw new HttpError(403, "blocked_by_customer");
  if (conversation.requestedAt) {
    // Deleted ones count too, or deleting would let a team write without end.
    const sent = await Message.countDocuments({ conversationId: conversation._id, senderType: "agent" });
    if (sent >= MAX_REQUEST_MESSAGES) throw new HttpError(409, "request_pending");
  }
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
