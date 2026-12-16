import { Schema, model, Types } from "mongoose";

export type ScheduledMessageStatus = "pending" | "sent" | "failed" | "canceled";

/** A text the team left to go out later in a conversation, in the name of whoever wrote it. */
export interface ScheduledMessageDoc {
  accountId: Types.ObjectId;
  conversationId: Types.ObjectId;
  /** Who wrote it: their permission is checked again when it goes out. */
  createdBy: { type: "user" | "token"; id: Types.ObjectId };
  text: string;
  sendAt: Date;
  status: ScheduledMessageStatus;
  /** The error code it failed with. */
  error?: string;
  /** The message it became. */
  messageId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const scheduledMessageSchema = new Schema<ScheduledMessageDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    createdBy: {
      type: { type: String, enum: ["user", "token"], required: true },
      id: { type: Schema.Types.ObjectId, required: true },
    },
    text: { type: String, required: true },
    sendAt: { type: Date, required: true },
    status: { type: String, enum: ["pending", "sent", "failed", "canceled"], default: "pending", required: true },
    error: { type: String },
    messageId: { type: Schema.Types.ObjectId, ref: "Message" },
  },
  { timestamps: true },
);
scheduledMessageSchema.index({ conversationId: 1, status: 1, sendAt: 1 });

export const ScheduledMessage = model<ScheduledMessageDoc>("ScheduledMessage", scheduledMessageSchema);
