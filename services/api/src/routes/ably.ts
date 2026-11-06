import { Router, type Router as ExpressRouter } from "express";
import { Conversation } from "@messages/db";
import type { AblyTokenResponse } from "@messages/shared-types";
import { resolveRequester } from "../middleware/requester.js";
import { accountNotificationsChannelName, createAblyTokenRequest } from "../lib/ably.js";
import { staffAccountIds } from "../lib/conversationAccess.js";
import { asyncHandler } from "../lib/asyncHandler.js";

export const ablyRouter: ExpressRouter = Router();

ablyRouter.use(resolveRequester);

ablyRouter.post(
  "/token",
  asyncHandler(async (req, res) => {
  let clientId: string;
  let capability: Record<string, string[]>;

  if (req.user || req.apiToken) {
    clientId = req.user ? `user:${req.user._id}` : `token:${req.apiToken!._id}`;
    capability = {};
    // Channel names carry only the conversation id, so scoping to "this account's
    // conversations" means enumerating them explicitly rather than a wildcard — a
    // wildcard here would leak other accounts' channels.
    const accountIds = await staffAccountIds(req, "messages:read");
    for (const accountId of accountIds) {
      capability[accountNotificationsChannelName(accountId)] = ["subscribe"];
    }
    const conversations = await Conversation.find({ accountId: { $in: accountIds } }).select("_id");
    for (const c of conversations) {
      capability[`conversation:${c._id}`] = ["subscribe", "presence"];
    }
    if (Object.keys(capability).length === 0) {
      return res.status(403).json({ error: "forbidden" });
    }
  } else {
    clientId = `customer:${req.customerId}`;
    const conversations = await Conversation.find({ customerId: req.customerId }).select("_id");
    // New threads (e.g. staff outreach) are announced here; the client then
    // re-authorizes to pick up the new conversation channel.
    capability = { [`customer:${req.customerId}:notifications`]: ["subscribe"] };
    for (const c of conversations) {
      capability[`conversation:${c._id}`] = ["subscribe", "presence"];
    }
  }

  const tokenRequest = await createAblyTokenRequest({ clientId, capability });
  res.json(tokenRequest as unknown as AblyTokenResponse);
  }),
);
