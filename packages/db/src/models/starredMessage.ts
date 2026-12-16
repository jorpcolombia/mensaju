import { Schema, model, Types } from "mongoose";

/** A message one person (not their team) keeps at hand, as WhatsApp's starred messages. */
export interface StarredMessageDoc {
  ownerType: "user" | "customer";
  ownerId: Types.ObjectId;
  messageId: Types.ObjectId;
  conversationId: Types.ObjectId;
  createdAt: Date;
}

const starredMessageSchema = new Schema<StarredMessageDoc>(
  {
    ownerType: { type: String, enum: ["user", "customer"], required: true },
    ownerId: { type: Schema.Types.ObjectId, required: true },
    messageId: { type: Schema.Types.ObjectId, ref: "Message", required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
starredMessageSchema.index({ ownerId: 1, ownerType: 1, messageId: 1 }, { unique: true });
// Serves "my starred messages of this conversation", newest first.
starredMessageSchema.index({ ownerId: 1, conversationId: 1, createdAt: -1 });
starredMessageSchema.index({ conversationId: 1 });

export const StarredMessage = model<StarredMessageDoc>("StarredMessage", starredMessageSchema);
