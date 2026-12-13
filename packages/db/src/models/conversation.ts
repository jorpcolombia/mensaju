import { Schema, model, Types } from "mongoose";

export interface ConversationDoc {
  accountId: Types.ObjectId;
  customerId: Types.ObjectId;
  /** What the account's team calls this customer. Never shown to the customer. */
  customerName?: string;
  lastMessageAt?: Date;
  lastMessagePreview?: string;
  createdAt: Date;
}

const conversationSchema = new Schema<ConversationDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    customerName: { type: String, maxlength: 120 },
    lastMessageAt: { type: Date },
    lastMessagePreview: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// One thread per account-customer pair.
conversationSchema.index({ accountId: 1, customerId: 1 }, { unique: true });

// Serves the agent-side "list an account's conversations" query, sorted by
// recency (GET /conversations as staff).
conversationSchema.index({ accountId: 1, lastMessageAt: -1 });

// Serves the customer-side "list my conversations across all accounts" query,
// sorted by recency (GET /conversations with req.customerId).
conversationSchema.index({ customerId: 1, lastMessageAt: -1 });

export const Conversation = model<ConversationDoc>("Conversation", conversationSchema);
