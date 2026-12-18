import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { Webhook, WebhookDelivery, type WebhookDoc, type WebhookEvent } from "@messages/db";
import type { Webhook as WebhookDto, WebhookDelivery as WebhookDeliveryDto, WebhookPayload } from "@messages/shared-types";
import type { HydratedDocument, Types } from "mongoose";
import { enqueue } from "./jobs.js";
import { postWebhook } from "./webhookTransport.js";
import { logger } from "./logger.js";

// Each account can have its own server told what happens in its conversations. One job per
// webhook and event, retried by the queue; every try is logged for a week.

/** Failed tries in a row (an event is tried up to ten times) before a webhook is turned off… */
export const MAX_CONSECUTIVE_FAILURES = 50;
/**
 * …and only once it has been failing this long, so that a server down for an afternoon gets its
 * events when it comes back instead of a webhook turned off (which drops the tries still waiting).
 */
export const FAILING_FOR_MS = 24 * 60 * 60 * 1000;

export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(32).toString("base64url")}`;
}

/** `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">`, as the account's server checks it. */
export function signWebhook(secret: string, body: string, timestamp: number): string {
  const digest = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

export function toWebhookDto(doc: HydratedDocument<WebhookDoc>): WebhookDto {
  return {
    id: String(doc._id),
    accountId: String(doc.accountId),
    url: doc.url,
    events: [...doc.events],
    enabled: !doc.disabledAt,
    disabledReason: doc.disabledAt ? doc.disabledReason : undefined,
    consecutiveFailures: doc.consecutiveFailures,
    lastSuccessAt: doc.lastSuccessAt?.toISOString(),
    lastFailureAt: doc.lastFailureAt?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toWebhookDeliveryDto(doc: { _id: Types.ObjectId } & Omit<WebhookDeliveryDto, "id" | "createdAt"> & { createdAt: Date }): WebhookDeliveryDto {
  return {
    id: String(doc._id),
    eventId: doc.eventId,
    event: doc.event,
    ok: doc.ok,
    statusCode: doc.statusCode,
    error: doc.error,
    durationMs: doc.durationMs,
    createdAt: doc.createdAt.toISOString(),
  };
}

/** Queues the event for every webhook of the account that wants it. Never throws. */
export async function emitWebhookEvent(
  accountId: Types.ObjectId | string,
  type: WebhookEvent,
  data: unknown,
): Promise<void> {
  try {
    const hooks = await Webhook.find({ accountId, events: type, disabledAt: { $exists: false } }).select("_id");
    if (!hooks.length) return;
    const payload: WebhookPayload = {
      id: `evt_${randomUUID()}`,
      type,
      createdAt: new Date().toISOString(),
      accountId: String(accountId),
      data,
    };
    await enqueue(
      ...hooks.map((hook) => ({
        name: "webhookDelivery" as const,
        data: { webhookId: String(hook._id), payload },
        id: `webhook-${hook._id}-${payload.id}`,
      })),
    );
  } catch (err) {
    logger.error({ err, event: type }, "webhook event could not be queued");
  }
}

/** One try to deliver. Throws when it failed, so the queue tries again. */
export async function deliverWebhook({ webhookId, payload }: { webhookId: string; payload: WebhookPayload }): Promise<void> {
  const hook = await Webhook.findById(webhookId);
  // Deleted or turned off meanwhile: nothing to do. A test is sent even to one that is off.
  if (!hook || (hook.disabledAt && payload.type !== "webhook.test")) return;
  const result = await sendToWebhook(hook, payload);
  if (!result.ok && payload.type !== "webhook.test") throw new Error(`webhook ${webhookId}: ${result.error ?? result.statusCode}`);
}

/** Posts the payload once, logs the try and keeps the webhook's health up to date. */
export async function sendToWebhook(
  hook: HydratedDocument<WebhookDoc>,
  payload: WebhookPayload,
): Promise<{ ok: boolean; statusCode?: number; error?: string }> {
  const body = JSON.stringify(payload);
  const started = Date.now();
  const { statusCode, error } = await postWebhook(hook.url, body, {
    "User-Agent": "Mensaju-Webhooks/1.0",
    "Mensaju-Event": payload.type,
    "Mensaju-Delivery": payload.id,
    "Mensaju-Signature": signWebhook(hook.secret, body, Math.floor(started / 1000)),
  });
  const ok = !error && statusCode !== undefined && statusCode >= 200 && statusCode < 300;
  const durationMs = Date.now() - started;
  await WebhookDelivery.create({
    webhookId: hook._id,
    eventId: payload.id,
    event: payload.type,
    ok,
    statusCode,
    error: ok ? undefined : (error ?? `HTTP ${statusCode}`),
    durationMs,
  }).catch(() => {});

  if (ok) {
    await Webhook.updateOne(
      { _id: hook._id },
      { $set: { consecutiveFailures: 0, lastSuccessAt: new Date() }, $unset: { failingSince: 1 } },
    );
  } else if (payload.type !== "webhook.test") {
    const now = new Date();
    const updated = await Webhook.findOneAndUpdate(
      { _id: hook._id },
      // $min sets it when it is missing and keeps it when the run already began.
      { $inc: { consecutiveFailures: 1 }, $set: { lastFailureAt: now }, $min: { failingSince: now } },
      { new: true },
    );
    if (
      updated &&
      !updated.disabledAt &&
      updated.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES &&
      now.getTime() - (updated.failingSince ?? now).getTime() >= FAILING_FOR_MS
    ) {
      await Webhook.updateOne(
        { _id: hook._id, disabledAt: { $exists: false } },
        { $set: { disabledAt: new Date(), disabledReason: "failures" } },
      );
    }
  }
  return { ok, statusCode, error };
}
