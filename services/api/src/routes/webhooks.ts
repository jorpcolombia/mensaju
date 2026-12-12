import { Router, raw, type Router as ExpressRouter, type Request as ExpressRequest } from "express";
import { verifyWebhook } from "@clerk/backend/webhooks";
import { env } from "../env.js";
import { handleClerkEvent } from "../lib/clerkEvents.js";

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
 * Clerk `user.created` / `user.updated` / `user.deleted` keep our local `users` in step with
 * Clerk (see lib/clerkEvents.ts). Organization membership and accounts are created through
 * our own API. Requires the raw body for Standard Webhooks signature verification.
 */
webhooksRouter.post("/clerk", raw({ type: "application/json" }), async (req, res) => {
  let event: Awaited<ReturnType<typeof verifyWebhook>>;
  try {
    event = await verifyWebhook(toFetchRequest(req), {
      signingSecret: env.clerkWebhookSigningSecret,
    });
  } catch (err) {
    return res
      .status(400)
      .json({ error: "webhook_verification_failed", detail: (err as Error).message });
  }
  try {
    await handleClerkEvent(event as unknown as Parameters<typeof handleClerkEvent>[0]);
    res.status(200).json({ ok: true });
  } catch (err) {
    // A non-2xx makes Clerk retry the delivery, which is what we want for a transient DB error.
    console.error("[clerk webhook] handler failed", err);
    res.status(500).json({ error: "webhook_handler_failed" });
  }
});
