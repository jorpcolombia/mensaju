import { Router, type Request, type Router as ExpressRouter } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { Account, Conversation, Message } from "@messages/db";
import type { AccountDoc, AttachmentDoc, ConversationDoc, MessageDoc } from "@messages/db";
import { DELETE_WINDOW_MS, EDIT_WINDOW_MS, messagePreview } from "@messages/shared-types";
import type {
  EditMessageRequest,
  ForwardMessageRequest,
  ForwardMessageResponse,
  ListMessagesResponse,
  MarkConversationReadResponse,
  MarkDeliveredRequest,
  MessageResponse,
  ReactToMessageRequest,
  ReactToMessageResponse,
  SearchMessagesResponse,
  SendMessageRequest,
  SendMessageResponse,
  TypingRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { loadAuthorizedConversation, staffAccountIds, staffHasPermission } from "../lib/conversationAccess.js";
import { getApprovalStatus, isBlockedStatus, rateLimitScope } from "../lib/accessControl.js";
import { checkAndIncrementRateLimit, refundRateLimit } from "../lib/rateLimit.js";
import { conversationChannelName, notificationsChannelName, publish } from "../lib/ably.js";
import { buildAttachmentKey, copyObject, deleteObject, getObjectSize, presignDownload } from "../lib/s3.js";
import { findAttachmentProblem } from "../lib/attachmentLimits.js";
import { toMessageDto, toReactionsDto } from "../lib/dto.js";
import { searchPattern, snippet } from "../lib/conversationSearch.js";
import { favoriteOwner, findSendableSticker } from "../lib/stickers.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { HttpError } from "../lib/httpError.js";
import { validateBody } from "../lib/validate.js";
import {
  editMessageSchema,
  forwardMessageSchema,
  listMessagesQuerySchema,
  markDeliveredSchema,
  reactToMessageSchema,
  searchMessagesQuerySchema,
  sendMessageSchema,
  typingSchema,
  updateMessageStatusSchema,
} from "../lib/schemas.js";
import { resolveOrCreateCustomer } from "../lib/identity.js";
import { notifyUnregisteredCustomer } from "../lib/customerNotify.js";
import { announceStatus, saveChangedMessage, storeMessage } from "../lib/messageDelivery.js";

export const messagesRouter: ExpressRouter = Router();

// This router is mounted at "/", so auth must be attached per route: a router-wide
// resolveRequester would run for every later router too (e.g. /admin, which uses a
// different Clerk app) and reject their tokens.

const STATUS_RANK = { sent: 0, delivered: 1, read: 2 } as const;

/** A jump to an old message brings this many more before it, and never more than the maximum. */
const CONTEXT_MESSAGES = 20;
const MAX_JUMP_MESSAGES = 2000;
const MAX_SEARCH_MATCHES = 100;

function senderOf(req: Request): Pick<MessageDoc, "senderType" | "senderId" | "viaApiToken"> {
  return {
    senderType: isStaff(req) ? "agent" : "customer",
    senderId: req.user?._id ?? req.apiToken?._id ?? new Types.ObjectId(req.customerId),
    viaApiToken: Boolean(req.apiToken),
  };
}

messagesRouter.get(
  "/conversations/:id/messages",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { conversation, forbidden } = await loadAuthorizedConversation(
      req,
      req.params.id,
      "messages:read",
    );
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const { limit: pageSize, before, until } = listMessagesQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = { conversationId: conversation._id };
    if (before) filter._id = { $lt: before };
    let limit = pageSize;
    if (before && until) {
      const between = await Message.countDocuments({
        conversationId: conversation._id,
        _id: { $gte: until, $lt: before },
      });
      limit = Math.min(Math.max(pageSize, between + CONTEXT_MESSAGES), MAX_JUMP_MESSAGES);
    }

    // Newest page first from the DB, returned oldest-first for display.
    const page = await Message.find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1);
    const hasMore = page.length > limit;
    const messages = page.slice(0, limit).reverse();

    const dtos = await Promise.all(
      messages.map(async (m) => {
        const dto = toMessageDto(m);
        dto.attachments = await Promise.all(
          dto.attachments.map(async (a) => ({ ...a, url: await presignDownload(a.s3Key, { fileName: a.fileName }) })),
        );
        return dto;
      }),
    );

    const body: ListMessagesResponse = {
      messages: dtos,
      nextCursor: hasMore && messages[0] ? String(messages[0]._id) : undefined,
    };
    res.json(body);
  }),
);

/** Finds text in one conversation. */
messagesRouter.get(
  "/conversations/:id/messages/search",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { conversation, forbidden } = await loadAuthorizedConversation(req, req.params.id!, "messages:read");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const pattern = searchPattern(searchMessagesQuerySchema.parse(req.query).q);
    const found = await Message.find({
      conversationId: conversation._id,
      text: { $regex: pattern, $options: "i" },
    })
      .sort({ _id: -1 })
      .limit(MAX_SEARCH_MATCHES)
      .select("senderType text createdAt");
    const body: SearchMessagesResponse = {
      matches: found.map((m) => ({
        id: String(m._id),
        senderType: m.senderType,
        text: snippet(m.text!, pattern),
        createdAt: m.createdAt.toISOString(),
      })),
    };
    res.json(body);
  }),
);

messagesRouter.post(
  "/messages",
  resolveRequester,
  validateBody(sendMessageSchema),
  asyncHandler(async (req, res) => {
    const { conversationId, accountId, customer, text, attachments, stickerId, replyToId, clientId } =
      req.body as SendMessageRequest;
    const staff = isStaff(req);
    const { senderId } = senderOf(req);
    /** The message a previous try already stored, when the sender never heard back. */
    const findEarlierTry = async () => (clientId ? Message.findOne({ senderId, clientId }) : null);

    let conversation: HydratedDocument<ConversationDoc> | null = null;
    let account: HydratedDocument<AccountDoc> | null = null;
    let conversationCreated = false;
    let outreach: NonNullable<SendMessageRequest["customer"]> | null = null;

    if (conversationId) {
      const result = await loadAuthorizedConversation(req, conversationId, "messages:send");
      if (result.forbidden) return res.status(403).json({ error: "forbidden" });
      conversation = result.conversation;
      if (!conversation) return res.status(404).json({ error: "not_found" });
      account = await Account.findById(conversation.accountId);
    } else if (customer && staff) {
      // A staff user names the account to send from; an API token is already bound to one.
      const targetId = req.apiToken ? String(req.apiToken.accountId) : accountId;
      if (!targetId) return res.status(400).json({ error: "accountId_required" });
      if (req.apiToken && accountId && accountId !== targetId) {
        return res.status(403).json({ error: "forbidden" });
      }
      account = await Account.findById(targetId);
      // Same answer for "no such account" and "not yours", so ids can't be probed.
      if (!account || !(await staffHasPermission(req, account, "messages:send"))) {
        return res.status(403).json({ error: "forbidden" });
      }
      outreach = customer;
    } else if (accountId && req.customerId) {
      account = await Account.findById(accountId);
      if (!account) return res.status(404).json({ error: "account_not_found" });
    } else {
      return res.status(400).json({ error: "conversationId_or_accountId_required" });
    }
    if (!account) return res.status(404).json({ error: "account_not_found" });

    const earlier = await findEarlierTry();
    if (earlier) {
      const body: SendMessageResponse = { message: toMessageDto(earlier) };
      return res.json(body);
    }

    // Approval checks run before anything is created, so a blocked/limited sender leaves no trace.
    // Customers replying inside an existing thread are never blocked by the account's status.
    const approvalStatus = await getApprovalStatus(account);
    if ((staff || !conversationId) && isBlockedStatus(approvalStatus)) {
      return res.status(403).json({ error: "account_blocked" });
    }
    const accountIdStr = String(account._id);

    // Attachment keys are scoped to a conversation, so they can only be sent
    // into an existing thread (new threads start with text).
    if (attachments?.length) {
      if (!conversation) return res.status(400).json({ error: "attachments_require_conversation" });
      const convId = String(conversation._id);
      for (const a of attachments) {
        const problem = findAttachmentProblem(a, accountIdStr, convId);
        if (problem) return res.status(400).json({ error: problem });
      }
      const sizes = await Promise.all(attachments.map((a) => getObjectSize(a.s3Key)));
      if (sizes.some((size) => size === null)) {
        return res.status(400).json({ error: "attachment_not_uploaded" });
      }
      // Trust the stored object size, not the client-declared one.
      for (const [i, a] of attachments.entries()) {
        if (findAttachmentProblem({ ...a, sizeBytes: sizes[i]! }, accountIdStr, convId)) {
          return res.status(400).json({ error: "attachment_too_large" });
        }
      }
    }

    const sticker = stickerId ? await findSendableSticker(stickerId, account, favoriteOwner(req)) : null;
    if (stickerId && !sticker) return res.status(400).json({ error: "sticker_not_available" });

    const answered =
      replyToId && conversation
        ? await Message.findOne({ _id: replyToId, conversationId: conversation._id })
        : null;
    if (replyToId && !answered) return res.status(400).json({ error: "reply_not_found" });

    const limitScope = rateLimitScope(account);
    let rateLimited = false;
    if (staff && approvalStatus === "pending") {
      const allowed = await checkAndIncrementRateLimit(limitScope);
      if (!allowed) return res.status(429).json({ error: "rate_limit_exceeded" });
      rateLimited = true;
    }

    try {
      let customerRegistered = true;
      if (!conversation) {
        let customerId: string;
        if (outreach) {
          const target = await resolveOrCreateCustomer(outreach.type, outreach.value);
          customerId = String(target._id);
          customerRegistered = Boolean(target.lastLoginAt);
        } else {
          customerId = req.customerId!;
        }
        const existing = await Conversation.findOne({ accountId: account._id, customerId });
        conversation =
          existing ??
          (await Conversation.create({ accountId: account._id, customerId }).catch(async (err) => {
            // Lost a race with a concurrent create: the unique index guarantees one thread per pair.
            if ((err as { code?: number }).code === 11000) {
              return Conversation.findOne({ accountId: account!._id, customerId });
            }
            throw err;
          }));
        conversationCreated = !existing;
        if (!conversation) throw new Error("conversation_create_failed");
      }

      if (outreach?.name) conversation.customerName = outreach.name;
      const message = await storeMessage(
        conversation,
        {
          ...senderOf(req),
          text,
          attachments: attachments ?? [],
          sticker: sticker
            ? { stickerId: sticker.id, label: sticker.label, animated: sticker.animated }
            : undefined,
          replyTo: answered
            ? {
                messageId: answered._id,
                senderType: answered.senderType,
                preview: messagePreview(answered),
              }
            : undefined,
          clientId,
        },
        { conversationCreated },
      );

      if (outreach && conversationCreated && !customerRegistered) {
        void notifyUnregisteredCustomer({
          type: outreach.type,
          value: outreach.value,
          senderName: account.name,
        });
      }

      const body: SendMessageResponse = { message: toMessageDto(message) };
      res.status(201).json(body);
    } catch (err) {
      // The send failed after a rate-limit slot was taken — give it back.
      if (rateLimited) await refundRateLimit(limitScope).catch(() => {});
      // Two tries of the same message at once: the other one stored it.
      const stored = (err as { code?: number }).code === 11000 ? await findEarlierTry() : null;
      if (stored) {
        const body: SendMessageResponse = { message: toMessageDto(stored) };
        return res.json(body);
      }
      throw err;
    }
  }),
);

/** Marks one message delivered/read. Only the recipient (the other party) may do this, and status never goes backwards. */
messagesRouter.post(
  "/messages/:id/status",
  resolveRequester,
  validateBody(updateMessageStatusSchema),
  asyncHandler(async (req, res) => {
    const { status } = req.body as { status: "delivered" | "read" };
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

    if (STATUS_RANK[status] > STATUS_RANK[message.status]) {
      message.status = status;
      const now = new Date();
      if (status === "delivered") message.deliveredAt = now;
      if (status === "read") {
        message.readAt = now;
        message.deliveredAt ??= now;
      }
      await message.save();
      await publish(
        conversationChannelName(String(message.conversationId)),
        "message.status",
        toMessageDto(message),
      ).catch(() => {});
      await announceStatus(conversation, message.senderType, status).catch(() => {});
    }

    res.json({ message: toMessageDto(message) });
  }),
);

/** A message in a conversation where the requester may write, unless it was deleted. */
async function loadMessageToChange(req: Request) {
  const id = req.params.id!;
  const message = Types.ObjectId.isValid(id) ? await Message.findById(id) : null;
  if (!message || message.deletedAt) throw new HttpError(404, "not_found");
  const { conversation, forbidden } = await loadAuthorizedConversation(
    req,
    String(message.conversationId),
    "messages:send",
  );
  if (forbidden || !conversation) throw new HttpError(403, "forbidden");
  const account = await Account.findById(conversation.accountId);
  if (isStaff(req) && (!account || isBlockedStatus(await getApprovalStatus(account)))) {
    throw new HttpError(403, "account_blocked");
  }
  return { message, conversation };
}

/** The same, sent by the requester's side (a whole team speaks as the account) within `windowMs`. */
async function loadOwnMessage(req: Request, windowMs: number) {
  const loaded = await loadMessageToChange(req);
  if (loaded.message.senderType !== senderOf(req).senderType) throw new HttpError(403, "not_your_message");
  if (Date.now() - loaded.message.createdAt.getTime() > windowMs) throw new HttpError(409, "too_late");
  return loaded;
}

messagesRouter.patch(
  "/messages/:id",
  resolveRequester,
  validateBody(editMessageSchema),
  asyncHandler(async (req, res) => {
    const { text } = req.body as EditMessageRequest;
    const { message, conversation } = await loadOwnMessage(req, EDIT_WINDOW_MS);
    if (!message.text) return res.status(400).json({ error: "only_text_can_be_edited" });
    if (message.text !== text) {
      message.text = text;
      message.editedAt = new Date();
      await saveChangedMessage(conversation, message);
    }
    const body: MessageResponse = { message: toMessageDto(message) };
    res.json(body);
  }),
);

/** Takes a message back for both sides. Its content is erased, quotes of it and files included. */
messagesRouter.delete(
  "/messages/:id",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { message, conversation } = await loadOwnMessage(req, DELETE_WINDOW_MS);
    const files = message.attachments.map((a) => a.s3Key);
    message.deletedAt = new Date();
    message.text = undefined;
    message.attachments = [];
    message.sticker = undefined;
    message.replyTo = undefined;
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
    res.json(body);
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

    const staff = isStaff(req);
    // Every check goes first, so that it reaches all the conversations or none.
    const targets: { conversation: HydratedDocument<ConversationDoc>; limitScope: string | null }[] = [];
    for (const conversationId of conversationIds) {
      const { conversation, forbidden } = await loadAuthorizedConversation(req, conversationId, "messages:send");
      if (forbidden) return res.status(403).json({ error: "forbidden" });
      const account = conversation && (await Account.findById(conversation.accountId));
      if (!account) return res.status(404).json({ error: "not_found" });
      const approvalStatus = await getApprovalStatus(account);
      if (staff && isBlockedStatus(approvalStatus)) return res.status(403).json({ error: "account_blocked" });
      const limited = staff && approvalStatus === "pending";
      targets.push({ conversation, limitScope: limited ? rateLimitScope(account) : null });
    }
    const spent: string[] = [];
    for (const { limitScope } of targets) {
      if (!limitScope) continue;
      if (!(await checkAndIncrementRateLimit(limitScope))) {
        await Promise.all(spent.map((scope) => refundRateLimit(scope)));
        return res.status(429).json({ error: "rate_limit_exceeded" });
      }
      spent.push(limitScope);
    }

    const { text, attachments, sticker } = original.toObject();
    const messages = [];
    for (const { conversation } of targets) {
      const copies = await copyAttachments(attachments, conversation);
      messages.push(
        await storeMessage(conversation, { ...senderOf(req), text, sticker, attachments: copies, forwarded: true }),
      );
    }
    const body: ForwardMessageResponse = { messages: messages.map(toMessageDto) };
    res.status(201).json(body);
  }),
);

/** Adds, changes or takes back the requester's reaction. Each side has one per message. */
messagesRouter.put(
  "/messages/:id/reaction",
  resolveRequester,
  validateBody(reactToMessageSchema),
  asyncHandler(async (req, res) => {
    const { emoji } = req.body as ReactToMessageRequest;
    const { message, conversation } = await loadMessageToChange(req);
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

/** Marks every unread message from the other party in a conversation as read. */
messagesRouter.post(
  "/conversations/:id/read",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { conversation, forbidden } = await loadAuthorizedConversation(
      req,
      req.params.id,
      "messages:read",
    );
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const otherParty = isStaff(req) ? "customer" : "agent";
    const unread = await Message.find({
      conversationId: conversation._id,
      senderType: otherParty,
      status: { $ne: "read" },
    }).select("_id");
    const ids = unread.map((m) => m._id);

    if (ids.length) {
      const now = new Date();
      await Message.updateMany({ _id: { $in: ids } }, [
        { $set: { status: "read", readAt: now, deliveredAt: { $ifNull: ["$deliveredAt", now] } } },
      ]);
      await publish(conversationChannelName(String(conversation._id)), "messages.read", {
        conversationId: String(conversation._id),
        messageIds: ids.map(String),
        readAt: now.toISOString(),
      }).catch(() => {});
      await announceStatus(conversation, otherParty, "read").catch(() => {});
    }

    const body: MarkConversationReadResponse = { messageIds: ids.map(String) };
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
