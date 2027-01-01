import { Account, Conversation, Customer, Message } from "@messages/db";
import type { ConversationDoc, MessageDoc } from "@messages/db";
import {
  messagePreview,
  type ConversationChangedEvent,
  type ConversationReadEvent,
  type Language,
  type MessageSenderType,
  type MessageStatus,
} from "@messages/shared-types";
import type { HydratedDocument, Types } from "mongoose";
import { conversationChannelName, notificationsChannelName, publish } from "./ably.js";
import { toMessageDto } from "./dto.js";
import { toApiMessage } from "./files.js";
import { enqueue } from "./jobs.js";
import { firstLink } from "./linkPreview.js";
import { pushToAccountStaff, pushToCustomer } from "./push.js";
import { needsTranscript } from "./transcription.js";
import { emitWebhookEvent } from "./webhooks.js";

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
    expiresAt: conversation.disappearAfterMs ? new Date(Date.now() + conversation.disappearAfterMs) : undefined,
  });
  conversation.lastMessageAt = message.createdAt;
  conversation.lastMessageId = message._id;
  conversation.lastMessagePreview = messagePreview(message);
  await conversation.save();

  const event = conversationCreated ? "conversation.created" : "conversation.updated";
  const conversationId = String(conversation._id);
  const messageId = String(message._id);
  const news: ConversationChangedEvent = {
    conversationId,
    accountId: String(conversation.accountId),
    messageId,
    senderType: message.senderType,
    lastMessageAt: message.createdAt.toISOString(),
    lastMessagePreview: conversation.lastMessagePreview,
  };
  await Promise.allSettled([
    publish(conversationChannelName(conversationId), "message.new", toMessageDto(message)),
    publish(notificationsChannelName(conversation, "agent"), event, news),
    publish(notificationsChannelName(conversation, "customer"), event, news),
    enqueue({ name: "messageNotification", data: { messageId }, id: `message-${messageId}` }),
    emitWebhookEvent(conversation.accountId, "message.created", webhookMessage(conversation, message)),
    firstLink(message.text)
      ? enqueue({ name: "linkPreview", data: { messageId }, id: `preview-${messageId}` })
      : undefined,
    needsTranscript(message)
      ? enqueue({ name: "transcription", data: { messageId }, id: `transcript-${messageId}` })
      : undefined,
    message.senderType === "customer"
      ? enqueue({ name: "autoReply", data: { messageId }, id: `auto-${messageId}` })
      : undefined,
    message.expiresAt
      ? enqueue({
          name: "expireMessage",
          data: { messageId },
          id: `expire-${messageId}`,
          delay: Math.max(1, message.expiresAt.getTime() - Date.now()),
        })
      : undefined,
  ]);
  return message;
}

/** What the account's server is told about a message. */
export function webhookMessage(conversation: ConversationRef, message: HydratedDocument<MessageDoc>) {
  return {
    conversationId: String(conversation._id),
    customerId: String(conversation.customerId),
    message: toApiMessage(toMessageDto(message)),
  };
}

/** Past this, a notification that could not be sent before is no longer news. */
const NOTIFY_WITHIN_MS = 60 * 60 * 1000;

const FROM_A_CUSTOMER: Record<Language, string> = {
  es: "Mensaje de un cliente",
  en: "Message from a customer",
  pt: "Mensagem de um cliente",
};

/** Leaves a push notification for each device of those who receive the message. */
export async function notifyMessage(messageId: string): Promise<void> {
  const message = await Message.findById(messageId);
  if (!message || message.deletedAt || message.status === "read") return;
  if (Date.now() - message.createdAt.getTime() > NOTIFY_WITHIN_MS) return;
  const conversation = await Conversation.findById(message.conversationId);
  const account = await Account.findById(message.accountId);
  if (!conversation || !account) return;

  const conversationId = String(conversation._id);
  const body = (language: Language) => messagePreview(message, language);
  if (message.senderType === "agent") {
    await pushToCustomer(conversation.customerId, messageId, {
      title: () => account.name,
      body,
      conversationId,
      url: `/conversations/received/${conversationId}`,
    });
  } else {
    const customer = await Customer.findById(conversation.customerId).select("displayName");
    await pushToAccountStaff(account, messageId, {
      title: (language) => conversation.customerName ?? customer?.displayName ?? FROM_A_CUSTOMER[language],
      body,
      conversationId,
      url: `/conversations/${conversationId}`,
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

/** Tells the rest of a side's inboxes that someone there has read the conversation. */
export function announceRead(conversation: ConversationRef, side: MessageSenderType): Promise<void> {
  const event: ConversationReadEvent = { conversationId: String(conversation._id) };
  return publish(notificationsChannelName(conversation, side), "conversation.read", event);
}

/** Saves a change to a message already sent, in the thread and, if it was the last one, in the inboxes. */
export async function saveChangedMessage(
  conversation: HydratedDocument<ConversationDoc>,
  message: HydratedDocument<MessageDoc>,
): Promise<void> {
  const link = firstLink(message.text);
  // An edit that changes the link changes the card; one that takes it out takes the card away.
  if (message.linkPreview && message.linkPreview.url !== link) message.linkPreview = undefined;
  await message.save();
  const conversationId = String(conversation._id);
  if (link && !message.linkPreview && message.editedAt) {
    await enqueue({
      name: "linkPreview",
      data: { messageId: String(message._id) },
      id: `preview-${message._id}-${message.editedAt.getTime()}`,
    });
  }
  const event: ConversationChangedEvent = { conversationId, accountId: String(conversation.accountId) };
  const news = [
    publish(conversationChannelName(conversationId), "message.updated", toMessageDto(message)),
    emitWebhookEvent(conversation.accountId, "message.updated", webhookMessage(conversation, message)),
  ];
  if (conversation.lastMessageAt?.getTime() === message.createdAt.getTime()) {
    conversation.lastMessagePreview = messagePreview(message);
    await conversation.save();
    for (const side of ["agent", "customer"] as const) {
      news.push(publish(notificationsChannelName(conversation, side), "conversation.updated", event));
    }
  }
  await Promise.allSettled(news);
}
