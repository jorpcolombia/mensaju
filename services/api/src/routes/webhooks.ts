import { createHash, timingSafeEqual } from "node:crypto";
import { json, Router, raw, type Router as ExpressRouter, type Request as ExpressRequest } from "express";
import { verifyWebhook } from "@clerk/backend/webhooks";
import { env } from "../env.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { handleClerkEvent } from "../lib/clerkEvents.js";
import { atriaMessageSchema } from "../lib/schemas.js";
import { validateBody } from "../lib/validate.js";
import { receiveWhatsAppMessage } from "../lib/whatsappLogin.js";
import { logger } from "../lib/logger.js";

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
    return res.status(400).json({ error: "webhook_verification_failed", detail: (err as Error).message });
  }
  try {
    await handleClerkEvent(event as unknown as Parameters<typeof handleClerkEvent>[0]);
    res.status(200).json({ ok: true });
  } catch (err) {
    // A non-2xx makes Clerk retry the delivery, which is what we want for a transient DB error.
    logger.error({ err }, "Clerk webhook handler failed");
    res.status(500).json({ error: "webhook_handler_failed" });
  }
});

const sha256 = (text: string) => createHash("sha256").update(text).digest();

/**
 * Atria calls this for each message that Mensaju's WhatsApp receives, with who wrote it. Whoever has
 * the secret can sign in as anyone, so it is checked before reading the body. When the answer carries
 * a `reply`, Atria sends it back to the person.
 */
webhooksRouter.post(
  "/atria",
  (req, res, next) => {
    const secret = env.atriaWebhookSecret;
    const given = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1];
    if (!secret || !given || !timingSafeEqual(sha256(given), sha256(secret))) {
      return res.status(401).json({ error: "unauthorized" });
    }
    next();
  },
  json(),
  validateBody(atriaMessageSchema),
  asyncHandler(async (req, res) => {
    const { contactid, text } = req.body as { contactid: string; text: string };
    res.json(await receiveWhatsAppMessage(contactid, text));
  }),
);
