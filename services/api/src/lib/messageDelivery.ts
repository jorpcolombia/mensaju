import { Account, Customer, Message } from "@messages/db";
import type { ConversationDoc, MessageDoc } from "@messages/db";
import { messagePreview, type MessageSenderType, type MessageStatus } from "@messages/shared-types";
import type { HydratedDocument, Types } from "mongoose";
import { conversationChannelName, notificationsChannelName, publish } from "./ably.js";
import { toMessageDto } from "./dto.js";
import { pushToAccountStaff, pushToCustomer } from "./push.js";

type ConversationRef = Pick<ConversationDoc, "accountId" | "customerId"> & { _id: Types.ObjectId };

/** Saves a message in its conversation and tells both sides about it. */
export async function storeMessage(
  conversation: HydratedDocument<ConversationDoc>,
  fields: Partial<MessageDoc>,
  { conversationCreated = false } = {},
): Promise<HydratedDocument<MessageDoc>> {
  const message = await Message.create({
    ...fields,
    conversationId: conversation._id,
    accountId: conversation.accountId,
    status: "sent",
  });
  conversation.lastMessageAt = message.createdAt;
  conversation.lastMessageId = message._id;
  conversation.lastMessagePreview = messagePreview(message);
  await conversation.save();

  const event = conversationCreated ? "conversation.created" : "conversation.updated";
  const conversationId = String(conversation._id);
  const news = { conversationId, messageId: String(message._id), senderType: message.senderType };
  await Promise.allSettled([
    publish(conversationChannelName(conversationId), "message.new", toMessageDto(message)),
    publish(notificationsChannelName(conversation, "agent"), event, news),
    publish(notificationsChannelName(conversation, "customer"), event, news),
  ]);
  // Not waited for: push services can be slow and the sender should not be.
  void notifyDevices(conversation, message).catch((err: unknown) => console.error("[push]", err));
  return message;
}

async function notifyDevices(conversation: HydratedDocument<ConversationDoc>, message: MessageDoc) {
  const conversationId = String(conversation._id);
  const body = messagePreview(message);
  const account = await Account.findById(conversation.accountId);
  if (message.senderType === "agent") {
    await pushToCustomer(conversation.customerId, {
      title: account?.name ?? "Mensaje nuevo",
      body,
      data: { conversationId, url: `/c/conversations/${conversationId}` },
    });
  } else if (account) {
    const customer = await Customer.findById(conversation.customerId).select("displayName");
    await pushToAccountStaff(account, {
      title: conversation.customerName ?? customer?.displayName ?? "Mensaje de un cliente",
      body,
      data: { conversationId, url: `/conversations/${conversationId}` },
    });
  }
}

/** Tells a side's inboxes how far its messages got, to keep the ticks in the list true. */
export function announceStatus(
  conversation: ConversationRef,
  senderType: MessageSenderType,
  status: Exclude<MessageStatus, "sent">,
): Promise<void> {
  return publish(notificationsChannelName(conversation, senderType), "conversation.status", {
    conversationId: String(conversation._id),
    status,
  });
}

/** Saves a change to a message already sent, in the thread and, if it was the last one, in the inboxes. */
export async function saveChangedMessage(
  conversation: HydratedDocument<ConversationDoc>,
  message: HydratedDocument<MessageDoc>,
): Promise<void> {
  await message.save();
  const conversationId = String(conversation._id);
  const news = [publish(conversationChannelName(conversationId), "message.updated", toMessageDto(message))];
  if (conversation.lastMessageAt?.getTime() === message.createdAt.getTime()) {
    conversation.lastMessagePreview = messagePreview(message);
    await conversation.save();
    for (const side of ["agent", "customer"] as const) {
      news.push(publish(notificationsChannelName(conversation, side), "conversation.updated", { conversationId }));
    }
  }
  await Promise.allSettled(news);
}
