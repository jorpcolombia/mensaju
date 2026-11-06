import { Router, raw, type Router as ExpressRouter, type Request as ExpressRequest } from "express";
import { verifyWebhook } from "@clerk/backend/webhooks";
import { User } from "@messages/db";
import { env } from "../env.js";

export const webhooksRouter: ExpressRouter = Router();

function toFetchRequest(req: ExpressRequest): Request {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(","));
  }
  const url = `${req.protocol}://${req.get("host")}${req.originalUrl}`;
  return new Request(url, { method: req.method, headers, body: req.body as Buffer });
}

/**
 * `user.created` on the Clerk app creates the local `users`
 * doc. Organization membership and accounts are created later through our own API
 * (create organization / accept invite / create personal account). Requires the raw body for Standard Webhooks signature verification.
 */
webhooksRouter.post("/clerk", raw({ type: "application/json" }), async (req, res) => {
  try {
    const event = await verifyWebhook(toFetchRequest(req), {
      signingSecret: env.clerkWebhookSigningSecret,
    });
    if (event.type === "user.created") {
      const clerkUserId = event.data.id;
      const displayName =
        [event.data.first_name, event.data.last_name].filter(Boolean).join(" ") ||
        event.data.email_addresses?.[0]?.email_address ||
        clerkUserId;
      await User.findOneAndUpdate(
        { clerkUserId },
        { $setOnInsert: { clerkUserId, displayName } },
        { upsert: true },
      );
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: "webhook_verification_failed", detail: (err as Error).message });
  }
});
