import { Schema, model, Types } from "mongoose";

export type AttachmentType = "image" | "video" | "audio";
export type MessageSenderType = "agent" | "customer";
export type MessageStatus = "sent" | "delivered" | "read";

export interface AttachmentDoc {
  type: AttachmentType;
  s3Key: string;
  mimeType: string;
  sizeBytes: number;
  durationMs?: number;
  width?: number;
  height?: number;
}

export interface MessageDoc {
  conversationId: Types.ObjectId;
  // Denormalized from the conversation.
  accountId: Types.ObjectId;
  senderType: MessageSenderType;
  /** A user id, an API token id (when viaApiToken), or a customer id. */
  senderId: Types.ObjectId;
  viaApiToken: boolean;
  text?: string;
  attachments: AttachmentDoc[];
  status: MessageStatus;
  deliveredAt?: Date;
  readAt?: Date;
  createdAt: Date;
}

const attachmentSchema = new Schema<AttachmentDoc>(
  {
    type: { type: String, enum: ["image", "video", "audio"], required: true },
    s3Key: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    durationMs: { type: Number },
    width: { type: Number },
    height: { type: Number },
  },
  { _id: false },
);

const messageSchema = new Schema<MessageDoc>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    senderType: { type: String, enum: ["agent", "customer"], required: true },
    senderId: { type: Schema.Types.ObjectId, required: true },
    viaApiToken: { type: Boolean, default: false },
    text: { type: String },
    attachments: { type: [attachmentSchema], default: [] },
    status: { type: String, enum: ["sent", "delivered", "read"], default: "sent" },
    deliveredAt: { type: Date },
    readAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ conversationId: 1, createdAt: 1 });
// Serves unread-count aggregation per conversation.
messageSchema.index({ conversationId: 1, senderType: 1, status: 1 });
// Narrows the text search of an account's inbox, newest first.
messageSchema.index({ accountId: 1, createdAt: -1 });

export const Message = model<MessageDoc>("Message", messageSchema);
