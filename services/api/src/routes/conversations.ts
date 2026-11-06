import { Router, type Router as ExpressRouter } from "express";
import { Account, Conversation, Message } from "@messages/db";
import type {
  ListConversationsResponse,
  StartConversationRequest,
  StartConversationResponse,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { getApprovalStatus, isBlockedStatus } from "../lib/accessControl.js";
import { staffAccountIds } from "../lib/conversationAccess.js";
import { avatarUrlFor } from "../lib/accountPresenter.js";
import { toConversationDto } from "../lib/dto.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import { listConversationsQuerySchema, startConversationSchema } from "../lib/schemas.js";

export const conversationsRouter: ExpressRouter = Router();

conversationsRouter.use(resolveRequester);

conversationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { limit, before, accountId } = listConversationsQuerySchema.parse(req.query);
    const staff = isStaff(req);

    const filter: Record<string, unknown> = {};
    if (staff) {
      // Staff see the conversations of every account they may read (optionally just one).
      let ids = await staffAccountIds(req, "messages:read");
      if (accountId) ids = ids.filter((id) => id === accountId);
      filter.accountId = { $in: ids };
    } else {
      filter.customerId = req.customerId;
    }
    if (before) filter.lastMessageAt = { $lt: new Date(before) };

    const page = await Conversation.find(filter)
      .sort({ lastMessageAt: -1 })
      .limit(limit + 1);
    const hasMore = page.length > limit;
    const conversations = page.slice(0, limit);

    // Unread = messages from the other party that the requester has not read.
    const otherParty = staff ? "customer" : "agent";
    const counts = await Message.aggregate<{ _id: unknown; count: number }>([
      {
        $match: {
          conversationId: { $in: conversations.map((c) => c._id) },
          senderType: otherParty,
          status: { $ne: "read" },
        },
      },
      { $group: { _id: "$conversationId", count: { $sum: 1 } } },
    ]);
    const unreadById = new Map(counts.map((c) => [String(c._id), c.count]));

    // Label each thread with the account's name and photo.
    const accounts = await Account.find({
      _id: { $in: [...new Set(conversations.map((c) => String(c.accountId)))] },
    });
    const accountById = new Map(accounts.map((a) => [String(a._id), a]));
    const avatarById = new Map(
      await Promise.all(accounts.map(async (a) => [String(a._id), await avatarUrlFor(a)] as const)),
    );

    const last = conversations[conversations.length - 1];
    const body: ListConversationsResponse = {
      conversations: conversations.map((c) => ({
        ...toConversationDto(c, unreadById.get(String(c._id)) ?? 0),
        accountName: accountById.get(String(c.accountId))?.name,
        accountAvatarUrl: avatarById.get(String(c.accountId)),
      })),
      nextCursor: hasMore && last?.lastMessageAt ? last.lastMessageAt.toISOString() : undefined,
    };
    res.json(body);
  }),
);

/** Customer-initiated: find-or-create the {accountId, customerId} thread. */
conversationsRouter.post(
  "/",
  validateBody(startConversationSchema),
  asyncHandler(async (req, res) => {
    if (!req.customerId) {
      return res.status(403).json({ error: "customers_only" });
    }
    const { accountId } = req.body as StartConversationRequest;

    const account = await Account.findById(accountId);
    if (!account) return res.status(404).json({ error: "account_not_found" });
    if (isBlockedStatus(await getApprovalStatus(account))) {
      return res.status(403).json({ error: "account_blocked" });
    }

    const conversation = await Conversation.findOneAndUpdate(
      { accountId, customerId: req.customerId },
      { $setOnInsert: { accountId, customerId: req.customerId } },
      { upsert: true, new: true },
    );

    const body: StartConversationResponse = { conversation: toConversationDto(conversation) };
    res.status(201).json(body);
  }),
);
