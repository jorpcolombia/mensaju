import { Conversation, Message, StarredMessage, type ConversationDoc } from "@messages/db";
import {
  DISAPPEAR_AFTER_MS,
  VIEW_ONCE_OPEN_SECONDS,
  messagePreview,
  type ConversationChangedEvent,
  type OpenViewOnceResponse,
} from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { conversationChannelName, notificationsChannelName, publish } from "./ably.js";
import { requireConversation } from "./conversationAccess.js";
import { toConversationDto, toMessageDto } from "./dto.js";
import { HttpError } from "./httpError.js";
import { enqueue } from "./jobs.js";
import { senderOf } from "./messages.js";
import { deleteObject, presignDownload } from "./s3.js";
import { emitWebhookEvent } from "./webhooks.js";

// What is not kept: messages of a conversation with disappearing messages on, removed with their
// files when their time comes, and view-once photos and videos, whose file goes soon after opening.

/** Turns disappearing messages on or off; either side may. Only messages sent afterwards disappear. */
export async function setDisappearing(req: Request, conversationId: string, afterMs: number | null) {
  if (afterMs !== null && !(DISAPPEAR_AFTER_MS as readonly number[]).includes(afterMs)) {
    throw new HttpError(400, "invalid_disappear_after");
  }
  const conversation = await requireConversation(req, conversationId, "messages:send");
  conversation.disappearAfterMs = afterMs ?? undefined;
  await conversation.save();
  const data = { conversationId: String(conversation._id), disappearAfterMs: afterMs, by: senderOf(req).senderType };
  await Promise.allSettled([
    publish(conversationChannelName(String(conversation._id)), "conversation.disappearing", data),
    emitWebhookEvent(conversation.accountId, "conversation.disappearing", data),
  ]);
  return toConversationDto(conversation);
}

/**
 * Leaves the removal of a disappearing message for later, when its job came early. Its own id:
 * BullMQ ignores a job whose id is still taken, as the running one's is.
 */
async function scheduleExpiry(messageId: Types.ObjectId, expiresAt: Date): Promise<void> {
  await enqueue({
    name: "expireMessage",
    data: { messageId: String(messageId) },
    id: `expire-${messageId}-${Date.now()}`,
    delay: Math.max(1, expiresAt.getTime() - Date.now()),
  });
}

/** Removes a disappearing message whose time came, with its files, and tells both sides. */
export async function expireMessage(messageId: string): Promise<void> {
  const message = await Message.findById(messageId);
  if (!message?.expiresAt) return;
  if (message.expiresAt.getTime() - Date.now() > 5000) return scheduleExpiry(message._id, message.expiresAt);
  await Promise.all(message.attachments.map((a) => deleteObject(a.s3Key).catch(() => {})));
  await StarredMessage.deleteMany({ messageId: message._id });
  await message.deleteOne();

  const conversation = await Conversation.findById(message.conversationId);
  if (!conversation) return;
  const conversationId = String(conversation._id);
  const news: Promise<unknown>[] = [
    publish(conversationChannelName(conversationId), "message.expired", { messageId }),
  ];
  if (String(conversation.lastMessageId) === messageId) {
    await refreshLastMessage(conversation);
    const event: ConversationChangedEvent = { conversationId, accountId: String(conversation.accountId) };
    for (const side of ["agent", "customer"] as const) {
      news.push(publish(notificationsChannelName(conversation, side), "conversation.updated", event));
    }
  }
  await Promise.allSettled(news);
}

/** After the last message is gone, the one before stands for the conversation in inboxes. */
async function refreshLastMessage(conversation: HydratedDocument<ConversationDoc>) {
  const previous = await Message.findOne({ conversationId: conversation._id }).sort({ _id: -1 });
  conversation.lastMessageId = previous?._id;
  conversation.lastMessagePreview = previous ? messagePreview(previous) : undefined;
  await conversation.save();
}

/**
 * Gives the recipient of a view-once photo or video a short link to it, once. Its file is removed
 * a few minutes later. Not for API tokens: the API never hands out storage links.
 */
export async function openViewOnce(req: Request, id: string): Promise<OpenViewOnceResponse> {
  if (req.apiToken) throw new HttpError(403, "open_in_app");
  const message = Types.ObjectId.isValid(id) ? await Message.findById(id) : null;
  if (!message || message.deletedAt || !message.viewOnce) throw new HttpError(404, "not_found");
  await requireConversation(req, String(message.conversationId), "messages:read");
  if (message.senderType === senderOf(req).senderType) throw new HttpError(403, "not_for_you");
  const file = message.attachments[0];
  const opened = await Message.findOneAndUpdate(
    { _id: message._id, viewedAt: { $exists: false } },
    { viewedAt: new Date() },
    { new: true },
  );
  if (!opened || !file) throw new HttpError(410, "already_viewed");

  await Promise.allSettled([
    publish(conversationChannelName(String(message.conversationId)), "message.updated", toMessageDto(opened)),
    enqueue({
      name: "purgeViewOnce",
      data: { messageId: String(message._id) },
      id: `view-once-${message._id}`,
      delay: VIEW_ONCE_OPEN_SECONDS * 1000,
    }),
  ]);
  return {
    url: await presignDownload(file.s3Key, { expiresInSeconds: VIEW_ONCE_OPEN_SECONDS }),
    type: file.type === "video" ? "video" : "image",
    mimeType: file.mimeType,
  };
}

/** Removes the file of a view-once message that was opened. */
export async function purgeViewOnce(messageId: string): Promise<void> {
  const message = await Message.findById(messageId);
  if (!message?.viewOnce || !message.viewedAt || !message.attachments.length) return;
  await Promise.all(message.attachments.map((a) => deleteObject(a.s3Key)));
  message.attachments = [];
  await message.save();
}
