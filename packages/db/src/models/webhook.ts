import { Schema, model, Types } from "mongoose";

export const WEBHOOK_EVENTS = [
  "message.created",
  "message.updated",
  "conversation.read",
  "conversation.accepted",
  "conversation.blocked",
  "conversation.unblocked",
  "conversation.labeled",
  "poll.voted",
  "conversation.disappearing",
  "note.created",
  "link.visited",
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/** An address of the account's own server that is told what happens in its conversations. */
export interface WebhookDoc {
  accountId: Types.ObjectId;
  url: string;
  /** Signs each delivery (HMAC-SHA256); it has to be kept as it is to sign. */
  secret: string;
  events: WebhookEvent[];
  createdBy: Types.ObjectId;
  /** Failed tries in a row; too many, for long enough, turn it off. */
  consecutiveFailures: number;
  /** When the current run of failures began; unset while it works. */
  failingSince?: Date;
  disabledAt?: Date;
  /** "failures" when it was turned off for failing, "manual" when someone did. */
  disabledReason?: "failures" | "manual";
  lastSuccessAt?: Date;
  lastFailureAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const webhookSchema = new Schema<WebhookDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    url: { type: String, required: true, maxlength: 500 },
    secret: { type: String, required: true },
    events: { type: [{ type: String, enum: WEBHOOK_EVENTS }], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    consecutiveFailures: { type: Number, default: 0 },
    failingSince: { type: Date },
    disabledAt: { type: Date },
    disabledReason: { type: String, enum: ["failures", "manual"] },
    lastSuccessAt: { type: Date },
    lastFailureAt: { type: Date },
  },
  { timestamps: true },
);

webhookSchema.index({ accountId: 1 });

export const Webhook = model<WebhookDoc>("Webhook", webhookSchema);

/** One try to deliver an event, kept a week so the account can see what its server answered. */
export interface WebhookDeliveryDoc {
  webhookId: Types.ObjectId;
  eventId: string;
  event: WebhookEvent | "webhook.test";
  ok: boolean;
  statusCode?: number;
  error?: string;
  durationMs: number;
  createdAt: Date;
}

const webhookDeliverySchema = new Schema<WebhookDeliveryDoc>(
  {
    webhookId: { type: Schema.Types.ObjectId, ref: "Webhook", required: true },
    eventId: { type: String, required: true },
    event: { type: String, enum: [...WEBHOOK_EVENTS, "webhook.test"], required: true },
    ok: { type: Boolean, required: true },
    statusCode: { type: Number },
    error: { type: String, maxlength: 300 },
    durationMs: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

webhookDeliverySchema.index({ webhookId: 1, createdAt: -1 });
webhookDeliverySchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export const WebhookDelivery = model<WebhookDeliveryDoc>("WebhookDelivery", webhookDeliverySchema);
