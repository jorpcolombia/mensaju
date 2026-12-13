import { Router, type Router as ExpressRouter } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { Account, Conversation, Message } from "@messages/db";
import type { AccountDoc, ConversationDoc } from "@messages/db";
import type {
  ListMessagesResponse,
  MarkConversationReadResponse,
  MarkDeliveredRequest,
  ReactToMessageRequest,
  ReactToMessageResponse,
  SendMessageRequest,
  SendMessageResponse,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { loadAuthorizedConversation, staffAccountIds, staffHasPermission } from "../lib/conversationAccess.js";
import { getApprovalStatus, isBlockedStatus, rateLimitScope } from "../lib/accessControl.js";
import { checkAndIncrementRateLimit, refundRateLimit } from "../lib/rateLimit.js";
import { conversationChannelName, publish } from "../lib/ably.js";
import { getObjectSize, presignDownload } from "../lib/s3.js";
import { findAttachmentProblem } from "../lib/attachmentLimits.js";
import { toMessageDto, toReactionsDto } from "../lib/dto.js";
import { messagePreview } from "@messages/shared-types";
import { favoriteOwner, findSendableSticker } from "../lib/stickers.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  listMessagesQuerySchema,
  markDeliveredSchema,
  reactToMessageSchema,
  sendMessageSchema,
  updateMessageStatusSchema,
} from "../lib/schemas.js";
import { resolveOrCreateCustomer } from "../lib/identity.js";
import { notifyUnregisteredCustomer } from "../lib/customerNotify.js";
import { fanOutNewMessage } from "../lib/messageDelivery.js";

export const messagesRouter: ExpressRouter = Router();

// This router is mounted at "/", so auth must be attached per route: a router-wide
// resolveRequester would run for every later router too (e.g. /admin, which uses a
// different Clerk app) and reject their tokens.

const STATUS_RANK = { sent: 0, delivered: 1, read: 2 } as const;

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

    const { limit, before } = listMessagesQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = { conversationId: conversation._id };
    if (before) filter._id = { $lt: before };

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
          dto.attachments.map(async (a) => ({ ...a, url: await presignDownload(a.s3Key) })),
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

messagesRouter.post(
  "/messages",
  resolveRequester,
  validateBody(sendMessageSchema),
  asyncHandler(async (req, res) => {
    const { conversationId, accountId, customer, text, attachments, stickerId, replyToId, clientId } =
      req.body as SendMessageRequest;
    const staff = isStaff(req);
    const senderId = req.user?._id ?? req.apiToken?._id ?? req.customerId;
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

      const senderType = staff ? "agent" : "customer";

      const message = await Message.create({
        conversationId: conversation._id,
        accountId: conversation.accountId,
        senderType,
        senderId,
        viaApiToken: Boolean(req.apiToken),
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
        status: "sent",
      });

      if (outreach?.name) conversation.customerName = outreach.name;
      conversation.lastMessageAt = message.createdAt;
      conversation.lastMessagePreview = messagePreview(message);
      await conversation.save();

      await fanOutNewMessage(conversation, message, { conversationCreated });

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

    const { forbidden } = await loadAuthorizedConversation(
      req,
      String(message.conversationId),
      "messages:read",
    );
    if (forbidden) return res.status(403).json({ error: "forbidden" });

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
    }

    res.json({ message: toMessageDto(message) });
  }),
);

/** Adds, changes or takes back the requester's reaction. Each side has one per message. */
messagesRouter.put(
  "/messages/:id/reaction",
  resolveRequester,
  validateBody(reactToMessageSchema),
  asyncHandler(async (req, res) => {
    const { emoji } = req.body as ReactToMessageRequest;
    const message = Types.ObjectId.isValid(req.params.id!) ? await Message.findById(req.params.id) : null;
    if (!message) return res.status(404).json({ error: "not_found" });

    const staff = isStaff(req);
    const { conversation, forbidden } = await loadAuthorizedConversation(
      req,
      String(message.conversationId),
      "messages:send",
    );
    if (forbidden || !conversation) return res.status(403).json({ error: "forbidden" });
    const account = await Account.findById(conversation.accountId);
    if (staff && (!account || isBlockedStatus(await getApprovalStatus(account)))) {
      return res.status(403).json({ error: "account_blocked" });
    }

    const field = `reactions.${staff ? "agent" : "customer"}`;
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
    }).select("_id");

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
        [...byConversation].map(([conversationId, messageIds]) =>
          publish(conversationChannelName(conversationId), "messages.delivered", {
            conversationId,
            messageIds,
            deliveredAt: now.toISOString(),
          }),
        ),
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
    }

    const body: MarkConversationReadResponse = { messageIds: ids.map(String) };
    res.json(body);
  }),
);
