import { Router, type Router as ExpressRouter } from "express";
import type { HydratedDocument } from "mongoose";
import { Account, Conversation, Message, type ConversationDoc } from "@messages/db";
import type {
  Conversation as ConversationDto,
  GetConversationResponse,
  ListConversationsResponse,
  StartConversationRequest,
  StartConversationResponse,
  UpdateConversationRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { getApprovalStatus, isBlockedStatus } from "../lib/accessControl.js";
import { loadAuthorizedConversation, staffAccountIds } from "../lib/conversationAccess.js";
import { accountIdsOfOrganization, searchConversations } from "../lib/conversationSearch.js";
import { accountAvatars } from "../lib/avatars.js";
import { toConversationDto } from "../lib/dto.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  listConversationsQuerySchema,
  startConversationSchema,
  updateConversationSchema,
} from "../lib/schemas.js";

export const conversationsRouter: ExpressRouter = Router();

conversationsRouter.use(resolveRequester);

/** Adds what each side needs to recognise a thread: unread count, account, and (staff only) the customer's name. */
async function presentConversations(
  conversations: HydratedDocument<ConversationDoc>[],
  staff: boolean,
): Promise<ConversationDto[]> {
  // Unread = messages from the other party that the requester has not read.
  const counts = await Message.aggregate<{ _id: unknown; count: number }>([
    {
      $match: {
        conversationId: { $in: conversations.map((c) => c._id) },
        senderType: staff ? "customer" : "agent",
        status: { $ne: "read" },
      },
    },
    { $group: { _id: "$conversationId", count: { $sum: 1 } } },
  ]);
  const unreadById = new Map(counts.map((c) => [String(c._id), c.count]));

  const accounts = await Account.find({
    _id: { $in: [...new Set(conversations.map((c) => String(c.accountId)))] },
  });
  const accountById = new Map(accounts.map((a) => [String(a._id), a]));
  const avatars = await accountAvatars(accounts);
  const avatarById = new Map(accounts.map((a, i) => [String(a._id), avatars[i]!.url]));

  return conversations.map((c) => ({
    ...toConversationDto(c, unreadById.get(String(c._id)) ?? 0),
    accountName: accountById.get(String(c.accountId))?.name,
    accountAvatarUrl: avatarById.get(String(c.accountId)),
    customerName: staff ? c.customerName : undefined,
  }));
}

conversationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { limit, before, accountId, organizationId, q } = listConversationsQuerySchema.parse(req.query);
    const staff = isStaff(req);

    let filter: Record<string, unknown> = {};
    let textById: Map<string, string> | undefined;
    if (staff) {
      // Staff see the conversations of every account they may read, or of one account or organization.
      let ids = await staffAccountIds(req, "messages:read");
      if (accountId) ids = ids.filter((id) => id === accountId);
      if (organizationId) ids = await accountIdsOfOrganization(ids, organizationId);
      filter.accountId = { $in: ids };
      if (q) {
        const search = await searchConversations(ids, q);
        filter = { ...filter, ...search.filter };
        textById = search.textById;
      }
    } else {
      filter.customerId = req.customerId;
    }
    if (before) filter.lastMessageAt = { $lt: new Date(before) };

    const page = await Conversation.find(filter)
      .sort({ lastMessageAt: -1 })
      .limit(limit + 1);
    const hasMore = page.length > limit;
    const conversations = page.slice(0, limit);

    const last = conversations[conversations.length - 1];
    const body: ListConversationsResponse = {
      conversations: (await presentConversations(conversations, staff)).map((c) => ({
        ...c,
        matchedText: textById?.get(c.id),
      })),
      nextCursor: hasMore && last?.lastMessageAt ? last.lastMessageAt.toISOString() : undefined,
    };
    res.json(body);
  }),
);

conversationsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const { conversation, forbidden } = await loadAuthorizedConversation(req, req.params.id, "messages:read");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });
    const [dto] = await presentConversations([conversation], isStaff(req));
    const body: GetConversationResponse = { conversation: dto! };
    res.json(body);
  }),
);

/** Staff name the customer so the whole team recognises (and can search) them. */
conversationsRouter.patch(
  "/:id",
  validateBody(updateConversationSchema),
  asyncHandler(async (req, res) => {
    if (!isStaff(req)) return res.status(403).json({ error: "staff_only" });
    const { conversation, forbidden } = await loadAuthorizedConversation(req, req.params.id, "messages:send");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const { customerName } = req.body as UpdateConversationRequest;
    conversation.customerName = customerName ?? undefined;
    await conversation.save();
    const [dto] = await presentConversations([conversation], true);
    const body: GetConversationResponse = { conversation: dto! };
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
