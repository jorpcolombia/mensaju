import { Schema, model, Types } from "mongoose";

/**
 * Customers of one account who get the same message at once. Each one receives it in their own
 * conversation with the account, so they never see one another.
 */
export interface BroadcastListDoc {
  accountId: Types.ObjectId;
  name: string;
  /** Conversations of the same account: one per customer in the list. */
  conversationIds: Types.ObjectId[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const broadcastListSchema = new Schema<BroadcastListDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    name: { type: String, required: true, maxlength: 80 },
    conversationIds: { type: [{ type: Schema.Types.ObjectId, ref: "Conversation" }], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

// Serves "the lists of these accounts", by name.
broadcastListSchema.index({ accountId: 1, name: 1 });

export const BroadcastList = model<BroadcastListDoc>("BroadcastList", broadcastListSchema);
