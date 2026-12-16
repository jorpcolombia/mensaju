import { Router, type Router as ExpressRouter } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { Account, Conversation, Message } from "@messages/db";
import type { AccountDoc, AttachmentDoc, ConversationDoc, MessageDoc } from "@messages/db";
import { DELETE_WINDOW_MS, messagePreview } from "@messages/shared-types";
import type { Request } from "express";
import type {
  Attachment,
  EditMessageRequest,
  Message as MessageDto,
  ForwardMessageRequest,
  ForwardMessageResponse,
  ListConversationMediaResponse,
  ListMessagesResponse,
  ListStarredMessagesResponse,
  MarkConversationReadResponse,
  MarkDeliveredRequest,
  MessageResponse,
  ReactToMessageRequest,
  ReactToMessageResponse,
  OpenViewOnceResponse,
  VotePollRequest,
  VotePollResponse,
  SearchMessagesResponse,
  SendMessageRequest,
  SendMessageResponse,
  TypingRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { loadAuthorizedConversation, staffAccountIds } from "../lib/conversationAccess.js";
import { getApprovalStatus, isBlockedStatus } from "../lib/accessControl.js";
import { reserveSend, type Reservation } from "../lib/plans.js";
import { conversationChannelName, notificationsChannelName, publish } from "../lib/ably.js";
import { buildAttachmentKey, copyObject, deleteObject, presignDownload } from "../lib/s3.js";
import { toMessageDto, toReactionsDto } from "../lib/dto.js";
import { resolveFileReferences, toApiMessage } from "../lib/files.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  editMessageSchema,
  forwardMessageSchema,
  conversationMediaQuerySchema,
  listMessagesQuerySchema,
  markDeliveredSchema,
  reactToMessageSchema,
  votePollSchema,
  searchMessagesQuerySchema,
  sendMessageSchema,
  typingSchema,
  updateMessageStatusSchema,
} from "../lib/schemas.js";
import { announceStatus, saveChangedMessage, storeMessage } from "../lib/messageDelivery.js";
import { openViewOnce } from "../lib/ephemeral.js";
import {
  editMessage,
  listConversationMedia,
  listMessages,
  listStarred,
  loadMessageToChange,
  loadOwnMessage,
  markConversationRead,
  votePoll,
  readReceiptsHidden,
  searchMessages,
  senderOf,
  sendMessage,
  setStarred,
} from "../lib/messages.js";

export const messagesRouter: ExpressRouter = Router();

// This router is mounted at "/", so auth must be attached per route: a router-wide
// resolveRequester would run for every later router too (e.g. /admin, which uses a
// different Clerk app) and reject their tokens.

const STATUS_RANK = { sent: 0, delivered: 1, read: 2 } as const;

/** The apps download files with signed links, added to each attachment. */
async function withDownloadUrls(messages: MessageDto[]): Promise<MessageDto[]> {
  return Promise.all(
    messages.map(async (m) => ({
      ...m,
      attachments: await Promise.all(
        m.attachments.map(async (a) => ({ ...a, url: await presignDownload(a.s3Key, { fileName: a.fileName }) })),
      ),
    })),
  );
}

/** API tokens see files by their id and download them through this server; the apps get signed links. */
function shown(req: Request, message: MessageDto) {
  return req.apiToken ? toApiMessage(message) : message;
}

messagesRouter.get(
  "/conversations/:id/messages",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { messages, nextCursor } = await listMessages(
      req,
      req.params.id!,
      listMessagesQuerySchema.parse(req.query),
    );
    if (req.apiToken) return res.json({ messages: messages.map(toApiMessage), nextCursor });
    const body: ListMessagesResponse = { messages: await withDownloadUrls(messages), nextCursor };
    res.json(body);
  }),
);

/** Photos and videos, documents, or messages with links: what a conversation's info shows. */
messagesRouter.get(
  "/conversations/:id/media",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { messages, nextCursor } = await listConversationMedia(
      req,
      req.params.id!,
      conversationMediaQuerySchema.parse(req.query),
    );
    if (req.apiToken) return res.json({ messages: messages.map(toApiMessage), nextCursor });
    const body: ListConversationMediaResponse = { messages: await withDownloadUrls(messages), nextCursor };
    res.json(body);
  }),
);

/** The requester's own starred messages of a conversation. */
messagesRouter.get(
  "/conversations/:id/starred",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: ListStarredMessagesResponse = {
      messages: await withDownloadUrls(await listStarred(req, req.params.id!)),
    };
    res.json(body);
  }),
);

messagesRouter.put(
  "/messages/:id/star",
  resolveRequester,
  asyncHandler(async (req, res) => {
    await setStarred(req, req.params.id!, true);
    res.status(204).end();
  }),
);

messagesRouter.delete(
  "/messages/:id/star",
  resolveRequester,
  asyncHandler(async (req, res) => {
    await setStarred(req, req.params.id!, false);
    res.status(204).end();
  }),
);

messagesRouter.get(
  "/conversations/:id/messages/search",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { q } = searchMessagesQuerySchema.parse(req.query);
    const body: SearchMessagesResponse = { matches: await searchMessages(req, req.params.id!, q) };
    res.json(body);
  }),
);

messagesRouter.post(
  "/messages",
  resolveRequester,
  validateBody(sendMessageSchema),
  asyncHandler(async (req, res) => {
    const request = req.body as Omit<SendMessageRequest, "attachments"> & {
      attachments?: (Attachment | { fileId: string })[];
    };
    const attachments = await resolveFileReferences(req, request.conversationId, request.attachments);
    const { message, created } = await sendMessage(req, { ...request, attachments });
    const body: SendMessageResponse = { message };
    res.status(created ? 201 : 200).json({ message: shown(req, body.message) });
  }),
);

/** Marks one message delivered/read. Only the recipient (the other party) may do this, and status never goes backwards. */
messagesRouter.post(
  "/messages/:id/status",
  resolveRequester,
  validateBody(updateMessageStatusSchema),
  asyncHandler(async (req, res) => {
    const { status: wanted } = req.body as { status: "delivered" | "read" };
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ error: "not_found" });

    const { conversation, forbidden } = await loadAuthorizedConversation(
      req,
      String(message.conversationId),
      "messages:read",
    );
    if (forbidden || !conversation) return res.status(403).json({ error: "forbidden" });

    const requesterIsSender = isStaff(req)
      ? message.senderType === "agent"
      : message.senderType === "customer";
    if (requesterIsSender) return res.status(403).json({ error: "cannot_update_own_message" });
    // Reading a request tells the team nothing until it is accepted.
    const status = !isStaff(req) && conversation.requestedAt && wanted === "read" ? "delivered" : wanted;

    if (STATUS_RANK[status] > STATUS_RANK[message.status]) {
      message.status = status;
      const now = new Date();
      if (status === "delivered") message.deliveredAt = now;
      if (status === "read") {
        message.readAt = now;
        message.deliveredAt ??= now;
        if (!isStaff(req) && (await readReceiptsHidden(req.customerId!))) message.receiptHidden = true;
      }
      await message.save();
      const told = toMessageDto(message);
      await publish(conversationChannelName(String(message.conversationId)), "message.status", told).catch(() => {});
      if (told.status !== "sent") await announceStatus(conversation, message.senderType, told.status).catch(() => {});
    }

    res.json({ message: shown(req, toMessageDto(message, { revealReceipt: !isStaff(req) })) });
  }),
);

messagesRouter.patch(
  "/messages/:id",
  resolveRequester,
  validateBody(editMessageSchema),
  asyncHandler(async (req, res) => {
    const { text } = req.body as EditMessageRequest;
    const body: MessageResponse = { message: await editMessage(req, req.params.id!, text) };
    res.json({ message: shown(req, body.message) });
  }),
);

/** Takes a message back for both sides. Its content is erased, quotes of it and files included. */
messagesRouter.delete(
  "/messages/:id",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { message, conversation } = await loadOwnMessage(req, req.params.id!, DELETE_WINDOW_MS);
    const files = message.attachments.map((a) => a.s3Key);
    message.deletedAt = new Date();
    message.text = undefined;
    message.attachments = [];
    message.sticker = undefined;
    message.replyTo = undefined;
    message.linkPreview = undefined;
    message.location = undefined;
    message.contact = undefined;
    message.interactive = undefined;
    message.interactiveReply = undefined;
    message.poll = undefined;
    message.reactions = undefined;
    await Message.updateMany(
      { conversationId: conversation._id, "replyTo.messageId": message._id },
      { "replyTo.preview": messagePreview(message) },
    );
    await saveChangedMessage(conversation, message);
    for (const result of await Promise.allSettled(files.map((key) => deleteObject(key)))) {
      if (result.status === "rejected") req.log.error(result.reason, "could not delete an attachment");
    }
    const body: MessageResponse = { message: toMessageDto(message) };
    res.json({ message: shown(req, body.message) });
  }),
);

/** Each conversation keeps its own files: their key tells who may read them. */
function copyAttachments(attachments: AttachmentDoc[], to: HydratedDocument<ConversationDoc>) {
  return Promise.all(
    attachments.map(async (a) => {
      const s3Key = buildAttachmentKey({
        accountId: String(to.accountId),
        conversationId: String(to._id),
        mimeType: a.mimeType,
      });
      await copyObject(a.s3Key, s3Key);
      return { ...a, s3Key };
    }),
  );
}

/** Copies a message into other conversations of the requester, marked as forwarded. */
messagesRouter.post(
  "/messages/:id/forward",
  resolveRequester,
  validateBody(forwardMessageSchema),
  asyncHandler(async (req, res) => {
    const { conversationIds } = req.body as ForwardMessageRequest;
    const id = req.params.id!;
    const original = Types.ObjectId.isValid(id) ? await Message.findById(id) : null;
    if (!original || original.deletedAt) return res.status(404).json({ error: "not_found" });
    const source = await loadAuthorizedConversation(req, String(original.conversationId), "messages:read");
    if (!source.conversation) return res.status(403).json({ error: "forbidden" });
    // A poll belongs to where it was asked.
    if (original.poll || original.viewOnce) return res.status(400).json({ error: "cannot_forward" });

    const staff = isStaff(req);
    // Every check goes first, so that it reaches all the conversations or none.
    const targets: { conversation: HydratedDocument<ConversationDoc>; account: HydratedDocument<AccountDoc>; unverified: boolean }[] = [];
    for (const conversationId of conversationIds) {
      const { conversation, forbidden } = await loadAuthorizedConversation(req, conversationId, "messages:send");
      if (forbidden) return res.status(403).json({ error: "forbidden" });
      const account = conversation && (await Account.findById(conversation.accountId));
      if (!account) return res.status(404).json({ error: "not_found" });
      const approvalStatus = await getApprovalStatus(account);
      if (staff && isBlockedStatus(approvalStatus)) return res.status(403).json({ error: "account_blocked" });
      targets.push({ conversation, account, unverified: approvalStatus === "pending" });
    }
    const reservations: Reservation[] = [];
    try {
      for (const { conversation, account, unverified } of staff ? targets : []) {
        reservations.push(await reserveSend(account, unverified, String(conversation.customerId)));
      }
    } catch (err) {
      await Promise.all(reservations.map((reservation) => reservation.release()));
      throw err;
    }

    const { text, attachments, sticker, location, contact } = original.toObject();
    const messages: HydratedDocument<MessageDoc>[] = [];
    try {
      for (const { conversation } of targets) {
        const copies = await copyAttachments(attachments, conversation);
        messages.push(
          await storeMessage(conversation, {
            ...senderOf(req),
            text,
            sticker,
            location,
            contact,
            attachments: copies,
            forwarded: true,
          }),
        );
      }
    } catch (err) {
      await Promise.all(reservations.slice(messages.length).map((reservation) => reservation.release()));
      throw err;
    }
    const body: ForwardMessageResponse = { messages: messages.map((m) => toMessageDto(m)) };
    res.status(201).json({ messages: body.messages.map((m) => shown(req, m)) });
  }),
);

/** Opens a view-once photo or video, once, for its recipient. */
messagesRouter.post(
  "/messages/:id/open",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: OpenViewOnceResponse = await openViewOnce(req, req.params.id!);
    res.json(body);
  }),
);

/** Chooses, changes or takes back the requester's side's vote in a poll. */
messagesRouter.put(
  "/messages/:id/vote",
  resolveRequester,
  validateBody(votePollSchema),
  asyncHandler(async (req, res) => {
    const { optionIds } = req.body as VotePollRequest;
    const body: VotePollResponse = { poll: await votePoll(req, req.params.id!, optionIds) };
    res.json(body);
  }),
);

/** Adds, changes or takes back the requester's reaction. Each side has one per message. */
messagesRouter.put(
  "/messages/:id/reaction",
  resolveRequester,
  validateBody(reactToMessageSchema),
  asyncHandler(async (req, res) => {
    const { emoji } = req.body as ReactToMessageRequest;
    const { message, conversation } = await loadMessageToChange(req, req.params.id!);
    const field = `reactions.${senderOf(req).senderType}`;
    // Only this side's field, so both can react at once.
    const updated = await Message.findByIdAndUpdate(
      message._id,
      emoji ? { $set: { [field]: emoji } } : { $unset: { [field]: 1 } },
      { new: true },
    );
    const reactions = toReactionsDto(updated?.reactions) ?? {};
    await publish(conversationChannelName(String(conversation._id)), "message.reaction", {
      messageId: String(message._id),
      reactions,
    }).catch(() => {});

    const body: ReactToMessageResponse = { reactions };
    res.json(body);
  }),
);

/**
 * Marks as delivered what the other party wrote in these conversations. Clients call it when an
 * inbox receives them, even if nobody opens the thread. Conversations out of reach are ignored.
 */
messagesRouter.post(
  "/conversations/delivered",
  resolveRequester,
  validateBody(markDeliveredSchema),
  asyncHandler(async (req, res) => {
    const { conversationIds } = req.body as MarkDeliveredRequest;
    const staff = isStaff(req);
    const mine = await Conversation.find({
      _id: { $in: conversationIds },
      ...(staff
        ? { accountId: { $in: await staffAccountIds(req, "messages:read") } }
        : { customerId: req.customerId }),
    }).select("_id accountId customerId");

    const waiting = await Message.find({
      conversationId: { $in: mine.map((c) => c._id) },
      senderType: staff ? "customer" : "agent",
      status: "sent",
    }).select("_id conversationId");
    if (waiting.length) {
      const now = new Date();
      // By status again: some may have been read meanwhile.
      await Message.updateMany(
        { _id: { $in: waiting.map((m) => m._id) }, status: "sent" },
        { status: "delivered", deliveredAt: now },
      );
      const byConversation = new Map<string, string[]>();
      for (const m of waiting) {
        const id = String(m.conversationId);
        byConversation.set(id, [...(byConversation.get(id) ?? []), String(m._id)]);
      }
      await Promise.allSettled(
        mine.flatMap((c) => {
          const conversationId = String(c._id);
          const messageIds = byConversation.get(conversationId);
          if (!messageIds) return [];
          return [
            publish(conversationChannelName(conversationId), "messages.delivered", {
              conversationId,
              messageIds,
              deliveredAt: now.toISOString(),
            }),
            announceStatus(c, staff ? "customer" : "agent", "delivered"),
          ];
        }),
      );
    }
    res.status(204).end();
  }),
);

messagesRouter.post(
  "/conversations/:id/read",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: MarkConversationReadResponse = { messageIds: await markConversationRead(req, req.params.id!) };
    res.json(body);
  }),
);

/** Shows the other side that the requester is writing. Nothing is stored. */
messagesRouter.post(
  "/conversations/:id/typing",
  resolveRequester,
  validateBody(typingSchema),
  asyncHandler(async (req, res) => {
    const { conversation, forbidden } = await loadAuthorizedConversation(req, req.params.id!, "messages:send");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });
    const { kind } = req.body as TypingRequest;
    await publish(notificationsChannelName(conversation, isStaff(req) ? "customer" : "agent"), "typing", {
      conversationId: String(conversation._id),
      kind,
    }).catch(() => {});
    res.status(204).end();
  }),
);
