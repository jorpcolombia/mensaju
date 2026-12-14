import { Router, type Router as ExpressRouter } from "express";
import type { HydratedDocument } from "mongoose";
import {
  Account,
  Conversation,
  ConversationPreference,
  Message,
  type ConversationDoc,
  type MessageDoc,
} from "@messages/db";
import { MAX_PINNED_CONVERSATIONS } from "@messages/shared-types";
import type {
  Conversation as ConversationDto,
  GetConversationResponse,
  ListConversationsResponse,
  StartConversationRequest,
  StartConversationResponse,
  UpdateConversationPreferencesRequest,
  UpdateConversationRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { getApprovalStatus, isBlockedStatus } from "../lib/accessControl.js";
import { loadAuthorizedConversation, staffAccountIds } from "../lib/conversationAccess.js";
import { accountIdsOfOrganization, searchConversations } from "../lib/conversationSearch.js";
import { listPreferences, type Preference } from "../lib/conversationPreferences.js";
import { favoriteOwner } from "../lib/stickers.js";
import { accountAvatars } from "../lib/avatars.js";
import { toConversationDto } from "../lib/dto.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  conversationPreferencesSchema,
  listConversationsQuerySchema,
  startConversationSchema,
  updateConversationSchema,
} from "../lib/schemas.js";

export const conversationsRouter: ExpressRouter = Router();

conversationsRouter.use(resolveRequester);

/**
 * Adds what each side needs to recognise a thread: unread count, account, how far the last message
 * got, their own preferences and (staff only) the customer's name.
 */
async function presentConversations(
  conversations: HydratedDocument<ConversationDoc>[],
  staff: boolean,
  preferences: Preference[],
): Promise<ConversationDto[]> {
  // Unread = messages from the other party that the requester has not read.
  const counts = await Message.aggregate<{ _id: unknown; count: number }>([
    {
      $match: {
        conversationId: { $in: conversations.map((c) => c._id) },
        senderType: staff ? "customer" : "agent",
        status: { $ne: "read" },
        deletedAt: { $exists: false },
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

  const last = await Message.find({
    _id: { $in: conversations.flatMap((c) => c.lastMessageId ?? []) },
    deletedAt: { $exists: false },
  }).select("conversationId senderType status");
  const lastById = new Map(last.map((m) => [String(m.conversationId), m]));
  const preferenceById = new Map(preferences.map((p) => [String(p.conversationId), p]));

  return conversations.map((c) => ({
    ...toConversationDto(c, unreadById.get(String(c._id)) ?? 0),
    ...presentPreference(preferenceById.get(String(c._id))),
    lastMessage: presentLastMessage(lastById.get(String(c._id))),
    accountName: accountById.get(String(c.accountId))?.name,
    accountAvatarUrl: avatarById.get(String(c.accountId)),
    customerName: staff ? c.customerName : undefined,
  }));
}

function presentPreference(p: Preference | undefined) {
  return { pinned: Boolean(p?.pinnedAt), archived: Boolean(p?.archived), muted: Boolean(p?.muted) };
}

function presentLastMessage(m?: Pick<MessageDoc, "senderType" | "status">): ConversationDto["lastMessage"] {
  return m && { senderType: m.senderType, status: m.status };
}

conversationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { limit, before, accountId, organizationId, q, archived } = listConversationsQuerySchema.parse(
      req.query,
    );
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

    // A search looks everywhere and goes by date. The list keeps the archived ones apart, and the
    // pinned ones on top of the first page whatever their date.
    const preferences = await listPreferences(req);
    const archivedIds = preferences.filter((p) => p.archived).map((p) => p.conversationId);
    const pinnedIds = q || archived ? [] : preferences.filter((p) => p.pinnedAt).map((p) => p.conversationId);
    let pinned: HydratedDocument<ConversationDoc>[] = [];
    let archivedCount: number | undefined;
    if (!before && !q && !archived) {
      const found = await Conversation.find({ ...filter, _id: { $in: pinnedIds } });
      pinned = pinnedIds.flatMap((id) => found.find((c) => c._id.equals(id)) ?? []);
      archivedCount = await Conversation.countDocuments({ ...filter, _id: { $in: archivedIds } });
    }

    if (!q) filter._id = archived ? { $in: archivedIds } : { $nin: [...archivedIds, ...pinnedIds] };
    if (before) filter.lastMessageAt = { $lt: new Date(before) };

    const page = await Conversation.find(filter)
      .sort({ lastMessageAt: -1 })
      .limit(limit + 1);
    const hasMore = page.length > limit;
    const conversations = page.slice(0, limit);

    const last = conversations[conversations.length - 1];
    const body: ListConversationsResponse = {
      archivedCount,
      conversations: (await presentConversations([...pinned, ...conversations], staff, preferences)).map((c) => ({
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
    const preferences = await listPreferences(req, [conversation._id]);
    const [dto] = await presentConversations([conversation], isStaff(req), preferences);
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
    const preferences = await listPreferences(req, [conversation._id]);
    const [dto] = await presentConversations([conversation], true, preferences);
    const body: GetConversationResponse = { conversation: dto! };
    res.json(body);
  }),
);

/** Pins, archives or silences a conversation for the requester alone, not for their team. */
conversationsRouter.put(
  "/:id/preferences",
  validateBody(conversationPreferencesSchema),
  asyncHandler(async (req, res) => {
    const owner = favoriteOwner(req);
    if (!owner) return res.status(403).json({ error: "forbidden" });
    const { conversation, forbidden } = await loadAuthorizedConversation(req, req.params.id!, "messages:read");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const { pinned, archived, muted } = req.body as UpdateConversationPreferencesRequest;
    if (pinned) {
      const others = { ...owner, conversationId: { $ne: conversation._id }, pinnedAt: { $exists: true } };
      if ((await ConversationPreference.countDocuments(others)) >= MAX_PINNED_CONVERSATIONS) {
        return res.status(409).json({ error: "too_many_pinned" });
      }
    }
    const set: Partial<Preference> = {};
    if (muted !== undefined) set.muted = muted;
    if (archived !== undefined) set.archived = archived;
    // Pinned and archived exclude each other.
    if (pinned) Object.assign(set, { pinnedAt: new Date(), archived: false });
    const unpin = pinned === false || (archived && !pinned);
    await ConversationPreference.updateOne(
      { ...owner, conversationId: conversation._id },
      { $set: set, ...(unpin ? { $unset: { pinnedAt: 1 } } : {}) },
      { upsert: true },
    );

    const preferences = await listPreferences(req, [conversation._id]);
    const [dto] = await presentConversations([conversation], isStaff(req), preferences);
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
