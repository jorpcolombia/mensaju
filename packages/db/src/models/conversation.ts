import { Schema, model, Types } from "mongoose";

export interface ConversationDoc {
  accountId: Types.ObjectId;
  customerId: Types.ObjectId;
  /** What the account's team calls this customer. Never shown to the customer. */
  customerName?: string;
  /**
   * The phone the team wrote to to start or continue this thread, so it already knows it. Never set
   * any other way: the API does not tell staff a customer's number otherwise.
   */
  customerPhone?: string;
  /**
   * The account's own identifier for this contact (a customer code, an affiliate number…), unique in
   * the account. Never shown to the customer.
   */
  externalId?: string;
  lastMessageAt?: Date;
  lastMessagePreview?: string;
  lastMessageId?: Types.ObjectId;
  /**
   * Set while the team wrote first and the customer has not accepted yet: a message request. The
   * customer accepts by writing back or pressing Accept; until then the team may send only a few.
   */
  requestedAt?: Date;
  acceptedAt?: Date;
  /** The customer blocked the account: it can't write to them until they unblock it. */
  blockedAt?: Date;
  /** Set by either side: new messages are removed this long after they are sent. */
  disappearAfterMs?: number;
  /** When the account last greeted the customer on its own. */
  greetedAt?: Date;
  /** When the account last answered on its own that the team is away. */
  awayRepliedAt?: Date;
  /** The account's labels on it. Never shown to the customer. */
  labelIds?: Types.ObjectId[];
  createdAt: Date;
}

const conversationSchema = new Schema<ConversationDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    customerName: { type: String, maxlength: 120 },
    customerPhone: { type: String },
    externalId: { type: String, maxlength: 64 },
    lastMessageAt: { type: Date },
    lastMessagePreview: { type: String },
    lastMessageId: { type: Schema.Types.ObjectId, ref: "Message" },
    requestedAt: { type: Date },
    acceptedAt: { type: Date },
    blockedAt: { type: Date },
    labelIds: { type: [{ type: Schema.Types.ObjectId, ref: "Label" }], default: undefined },
    greetedAt: { type: Date },
    disappearAfterMs: { type: Number },
    awayRepliedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// One thread per account-customer pair.
conversationSchema.index({ accountId: 1, customerId: 1 }, { unique: true });

// Each contact's identifier names one conversation of the account.
conversationSchema.index(
  { accountId: 1, externalId: 1 },
  { unique: true, partialFilterExpression: { externalId: { $type: "string" } } },
);

// Each ends in _id because the lists sort by it too (CONVERSATION_ORDER), to break ties.
// Serves the agent-side "list an account's conversations" query, sorted by
// recency (GET /conversations as staff).
conversationSchema.index({ accountId: 1, lastMessageAt: -1, _id: -1 });

// Serves the customer-side "list my conversations across all accounts" query,
// sorted by recency (GET /conversations with req.customerId).
conversationSchema.index({ customerId: 1, lastMessageAt: -1, _id: -1 });

// Serves the inbox filtered by a label.
conversationSchema.index({ labelIds: 1, lastMessageAt: -1, _id: -1 });

export const Conversation = model<ConversationDoc>("Conversation", conversationSchema);

/** How one person (not their whole team) keeps a conversation in their own list. */
export interface ConversationPreferenceDoc {
  ownerType: "user" | "customer";
  ownerId: Types.ObjectId;
  conversationId: Types.ObjectId;
  pinnedAt?: Date;
  archived: boolean;
  /** No notifications. */
  muted: boolean;
  /** Marked to come back to: it shows as unread until they open it. */
  markedUnread?: boolean;
  /** Marked unread from one message on: when it was written, so what the other party wrote since counts as unread. */
  unreadFrom?: Date;
  unreadFromMessageId?: Types.ObjectId;
}

const conversationPreferenceSchema = new Schema<ConversationPreferenceDoc>({
  ownerType: { type: String, enum: ["user", "customer"], required: true },
  ownerId: { type: Schema.Types.ObjectId, required: true },
  conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
  pinnedAt: { type: Date },
  archived: { type: Boolean, default: false },
  muted: { type: Boolean, default: false },
  markedUnread: { type: Boolean },
  unreadFrom: { type: Date },
  unreadFromMessageId: { type: Schema.Types.ObjectId },
});
conversationPreferenceSchema.index({ ownerId: 1, ownerType: 1, conversationId: 1 }, { unique: true });
// Serves "who muted this conversation" when a message arrives.
conversationPreferenceSchema.index({ conversationId: 1, muted: 1 });

export const ConversationPreference = model<ConversationPreferenceDoc>(
  "ConversationPreference",
  conversationPreferenceSchema,
);
