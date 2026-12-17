import { Router, type Router as ExpressRouter } from "express";
import { Conversation } from "@messages/db";
import type { AblyTokenResponse } from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import {
  accountNotificationsChannelName,
  conversationChannelName,
  teamChannelName,
  createAblyTokenRequest,
  customerNotificationsChannelName,
} from "../lib/ably.js";
import { loadAuthorizedConversation, staffAccountIds } from "../lib/conversationAccess.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { ablyTokenSchema } from "../lib/schemas.js";

export const ablyRouter: ExpressRouter = Router();

ablyRouter.use(resolveRequester, (req, res, next) => {
  // Realtime is for the apps of this site: API tokens hear of new messages through webhooks.
  if (req.apiToken) return res.status(404).json({ error: "not_found" });
  next();
});

/**
 * A token lists every channel it may use, and it can't grow without end: an account may have
 * thousands of conversations. Clients ask for the one they have open; those that don't say get
 * the most recent.
 */
const MAX_CONVERSATIONS = 200;

ablyRouter.post(
  "/token",
  asyncHandler(async (req, res) => {
    const { conversationId } = ablyTokenSchema.parse(req.body ?? {});
    const clientId = req.user
      ? `user:${req.user._id}`
      : req.apiToken
        ? `token:${req.apiToken._id}`
        : `customer:${req.customerId}`;
    const capability: Record<string, string[]> = {};
    const allow = (id: string) => (capability[conversationChannelName(id)] = ["subscribe", "presence"]);

    if (conversationId) {
      const { conversation, forbidden } = await loadAuthorizedConversation(req, conversationId, "messages:read");
      if (forbidden) return res.status(403).json({ error: "forbidden" });
      if (!conversation) return res.status(404).json({ error: "not_found" });
      allow(conversationId);
      if (isStaff(req)) capability[teamChannelName(conversationId)] = ["subscribe"];
    } else {
      let filter: Record<string, unknown>;
      if (isStaff(req)) {
        const accountIds = await staffAccountIds(req, "messages:read");
        if (!accountIds.length) return res.status(403).json({ error: "forbidden" });
        for (const id of accountIds) capability[accountNotificationsChannelName(id)] = ["subscribe"];
        filter = { accountId: { $in: accountIds } };
      } else {
        capability[customerNotificationsChannelName(req.customerId!)] = ["subscribe"];
        filter = { customerId: req.customerId };
      }
      if (conversationId === undefined) {
        const recent = await Conversation.find(filter)
          .sort({ lastMessageAt: -1 })
          .limit(MAX_CONVERSATIONS)
          .select("_id");
        for (const c of recent) allow(String(c._id));
      }
    }

    const tokenRequest = await createAblyTokenRequest({ clientId, capability });
    res.json(tokenRequest as unknown as AblyTokenResponse);
  }),
);
