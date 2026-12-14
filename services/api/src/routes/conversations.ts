import { Router, type Router as ExpressRouter } from "express";
import { Account, Conversation, ConversationPreference } from "@messages/db";
import { MAX_PINNED_CONVERSATIONS } from "@messages/shared-types";
import type {
  GetConversationResponse,
  StartConversationRequest,
  StartConversationResponse,
  UpdateConversationPreferencesRequest,
  UpdateConversationRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { getApprovalStatus, isBlockedStatus } from "../lib/accessControl.js";
import { loadAuthorizedConversation } from "../lib/conversationAccess.js";
import { listConversations, presentConversations } from "../lib/conversations.js";
import { rememberCustomerLanguage } from "../lib/language.js";
import { listPreferences, type Preference } from "../lib/conversationPreferences.js";
import { favoriteOwner } from "../lib/stickers.js";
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

conversationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    if (req.customerId) await rememberCustomerLanguage(req.customerId, req);
    res.json(await listConversations(req, listConversationsQuerySchema.parse(req.query)));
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
