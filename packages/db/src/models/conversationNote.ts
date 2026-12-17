import { Schema, model, type Types } from "mongoose";

/**
 * A note the account's team leaves in a conversation for itself: the customer never sees it.
 * It can mention members of the team, who are notified.
 */
export interface ConversationNoteDoc {
  accountId: Types.ObjectId;
  conversationId: Types.ObjectId;
  /** A user of the team, or one of the account's API tokens; `name` as it was when written. */
  author: { type: "user" | "token"; id: Types.ObjectId; name: string };
  text: string;
  /** Users mentioned, who were notified. */
  mentions: Types.ObjectId[];
  createdAt: Date;
}

const noteSchema = new Schema<ConversationNoteDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    author: {
      type: { type: String, enum: ["user", "token"], required: true },
      id: { type: Schema.Types.ObjectId, required: true },
      name: { type: String, required: true },
    },
    text: { type: String, required: true, maxlength: 4096 },
    mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
noteSchema.index({ conversationId: 1, _id: -1 });

export const ConversationNote = model<ConversationNoteDoc>("ConversationNote", noteSchema);
