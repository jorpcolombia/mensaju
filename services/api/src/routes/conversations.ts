import { Router, type Request, type Response, type Router as ExpressRouter } from "express";
import { Account, Conversation, ConversationPreference, Message } from "@messages/db";
import { MAX_PINNED_CONVERSATIONS } from "@messages/shared-types";
import type {
  GetConversationResponse,
  ReportConversationRequest,
  SetConversationLabelsRequest,
  SetDisappearingRequest,
  StartConversationRequest,
  StartConversationResponse,
  UpdateConversationPreferencesRequest,
  UpdateConversationRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { getApprovalStatus, isBlockedStatus } from "../lib/accessControl.js";
import { loadAuthorizedConversation } from "../lib/conversationAccess.js";
import { takeInboxSearch } from "../lib/conversationSearch.js";
import { assertExternalIdFree, externalIdTaken, listConversations, presentConversations } from "../lib/conversations.js";
import { rememberCustomerLanguage } from "../lib/language.js";
import { listPreferences, type Preference } from "../lib/conversationPreferences.js";
import { favoriteOwner } from "../lib/stickers.js";
import { acceptRequest, setBlocked } from "../lib/messageRequests.js";
import { markConversationRead } from "../lib/messages.js";
import { reportConversation } from "../lib/reports.js";
import { toConversationDto } from "../lib/dto.js";
import { setConversationLabels } from "../lib/teamTools.js";
import { setDisappearing } from "../lib/ephemeral.js";
import { recordLinkVisit } from "../lib/linkVisits.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  conversationPreferencesSchema,
  listConversationsQuerySchema,
  reportConversationSchema,
  setConversationLabelsSchema,
  setDisappearingSchema,
  startConversationSchema,
  updateConversationSchema,
} from "../lib/schemas.js";

export const conversationsRouter: ExpressRouter = Router();

conversationsRouter.use(resolveRequester);

conversationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    if (req.customerId) await rememberCustomerLanguage(req.customerId, req);
    const query = listConversationsQuerySchema.parse(req.query);
    // Searching the whole inbox reads every message of it: limited apart from listing.
    if (query.q && isStaff(req)) await takeInboxSearch(req);
    res.json(await listConversations(req, query));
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

/** Staff name the customer, or give them the account's own identifier, so the whole team recognises (and can search) them. */
conversationsRouter.patch(
  "/:id",
  validateBody(updateConversationSchema),
  asyncHandler(async (req, res) => {
    if (!isStaff(req)) return res.status(403).json({ error: "staff_only" });
    const { conversation, forbidden } = await loadAuthorizedConversation(req, req.params.id, "messages:send");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const { customerName, externalId } = req.body as UpdateConversationRequest;
    if (customerName !== undefined) conversation.customerName = customerName ?? undefined;
    if (externalId !== undefined) {
      if (externalId) await assertExternalIdFree(conversation.accountId, externalId, conversation._id);
      conversation.externalId = externalId ?? undefined;
    }
    await conversation.save().catch(externalIdTaken);
    const preferences = await listPreferences(req, [conversation._id]);
    const [dto] = await presentConversations([conversation], true, preferences);
    const body: GetConversationResponse = { conversation: dto! };
    res.json(body);
  }),
);

/** Turns disappearing messages on or off. Either side may. */
conversationsRouter.put(
  "/:id/disappearing",
  validateBody(setDisappearingSchema),
  asyncHandler(async (req, res) => {
    const { afterMs } = req.body as SetDisappearingRequest;
    const body: GetConversationResponse = { conversation: await setDisappearing(req, req.params.id!, afterMs) };
    res.json(body);
  }),
);

/** Replaces the account's labels on a conversation. The customer never sees them. */
conversationsRouter.put(
  "/:id/labels",
  validateBody(setConversationLabelsSchema),
  asyncHandler(async (req, res) => {
    const { labelIds } = req.body as SetConversationLabelsRequest;
    const conversation = await setConversationLabels(req, req.params.id!, labelIds);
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

    const { pinned, archived, muted, unread, unreadFromMessageId } = req.body as UpdateConversationPreferencesRequest;
    // Unread from a message on: only from one the other party wrote in this conversation.
    const from = unreadFromMessageId
      ? await Message.findOne({
          _id: unreadFromMessageId,
          conversationId: conversation._id,
          senderType: isStaff(req) ? "customer" : "agent",
          deletedAt: { $exists: false },
        }).select("createdAt")
      : null;
    if (unreadFromMessageId && !from) return res.status(404).json({ error: "message_not_found" });
    if (pinned) {
      const others = { ...owner, conversationId: { $ne: conversation._id }, pinnedAt: { $exists: true } };
      if ((await ConversationPreference.countDocuments(others)) >= MAX_PINNED_CONVERSATIONS) {
        return res.status(409).json({ error: "too_many_pinned" });
      }
    }
    const set: Partial<Preference> = {};
    if (muted !== undefined) set.muted = muted;
    if (archived !== undefined) set.archived = archived;
    if (unread !== undefined) set.markedUnread = unread;
    if (from) Object.assign(set, { markedUnread: true, unreadFrom: from.createdAt, unreadFromMessageId: from._id });
    // Pinned and archived exclude each other.
    if (pinned) Object.assign(set, { pinnedAt: new Date(), archived: false });
    const unset: Record<string, 1> = {};
    if (pinned === false || (archived && !pinned)) unset.pinnedAt = 1;
    // A plain mark (or none) leaves no message to count from.
    if (unread !== undefined && !from) Object.assign(unset, { unreadFrom: 1, unreadFromMessageId: 1 });
    await ConversationPreference.updateOne(
      { ...owner, conversationId: conversation._id },
      { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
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
    const { accountId, visit } = req.body as StartConversationRequest;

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
    if (visit) await recordLinkVisit(conversation, visit);

    const body: StartConversationResponse = { conversation: toConversationDto(conversation) };
    res.status(201).json(body);
  }),
);

// ---- What a customer decides about an account that writes to them ----------

/** The conversation of the customer making the request, already presented, or an error answered. */
async function customerConversation(req: Request, res: Response) {
  if (!req.customerId) {
    res.status(403).json({ error: "customers_only" });
    return null;
  }
  const { conversation, forbidden } = await loadAuthorizedConversation(req, req.params.id!, "messages:read");
  if (forbidden || !conversation) {
    res.status(404).json({ error: "not_found" });
    return null;
  }
  return conversation;
}

async function answerWith(req: Request, res: Response, conversation: NonNullable<Awaited<ReturnType<typeof customerConversation>>>) {
  const preferences = await listPreferences(req, [conversation._id]);
  const [dto] = await presentConversations([conversation], false, preferences);
  const body: GetConversationResponse = { conversation: dto! };
  res.json(body);
}

/** Accepts a message request: the team may write freely from now on. Writing back does the same. */
conversationsRouter.post(
  "/:id/accept",
  asyncHandler(async (req, res) => {
    const conversation = await customerConversation(req, res);
    if (!conversation) return;
    if (conversation.blockedAt) return res.status(409).json({ error: "account_blocked_by_you" });
    await acceptRequest(conversation);
    // Accepted from the open thread: what it holds has been read, and now the account may know.
    await markConversationRead(req, req.params.id!);
    await answerWith(req, res, conversation);
  }),
);

/** The account can't write to the customer any more, until they unblock it. */
conversationsRouter.post(
  "/:id/block",
  asyncHandler(async (req, res) => {
    const conversation = await customerConversation(req, res);
    if (!conversation) return;
    await setBlocked(conversation, true);
    await answerWith(req, res, conversation);
  }),
);

conversationsRouter.delete(
  "/:id/block",
  asyncHandler(async (req, res) => {
    const conversation = await customerConversation(req, res);
    if (!conversation) return;
    await setBlocked(conversation, false);
    await answerWith(req, res, conversation);
  }),
);

/** Tells the platform admins the account misbehaves, with its last messages; optionally blocks it too. */
conversationsRouter.post(
  "/:id/report",
  validateBody(reportConversationSchema),
  asyncHandler(async (req, res) => {
    const conversation = await customerConversation(req, res);
    if (!conversation) return;
    await reportConversation(conversation, req.body as ReportConversationRequest);
    await answerWith(req, res, conversation);
  }),
);
