import { Schema, model, Types } from "mongoose";

export const REPORT_REASONS = ["spam", "scam", "offensive", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = "open" | "dismissed" | "actioned";

/** What the account wrote last when it was reported, kept as it was even if they delete it later. */
export interface ReportedMessage {
  senderType: "agent" | "customer";
  preview: string;
  createdAt: Date;
}

/** A customer told the platform admins that an account misbehaves. */
export interface AccountReportDoc {
  accountId: Types.ObjectId;
  /** Unset when the customer deleted their data; the report stays as evidence. */
  customerId?: Types.ObjectId;
  conversationId?: Types.ObjectId;
  reason: ReportReason;
  note?: string;
  messages: ReportedMessage[];
  status: ReportStatus;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const reportedMessageSchema = new Schema<ReportedMessage>(
  {
    senderType: { type: String, enum: ["agent", "customer"], required: true },
    preview: { type: String, required: true },
    createdAt: { type: Date, required: true },
  },
  { _id: false },
);

const accountReportSchema = new Schema<AccountReportDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation" },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    note: { type: String, maxlength: 1000 },
    messages: { type: [reportedMessageSchema], default: [] },
    status: { type: String, enum: ["open", "dismissed", "actioned"], default: "open" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    reviewedAt: { type: Date },
  },
  { timestamps: true },
);

// The admins' queue, oldest first; and how many reports an account has.
accountReportSchema.index({ status: 1, createdAt: 1 });
accountReportSchema.index({ accountId: 1, status: 1 });
// One open report per conversation: reporting again updates it.
accountReportSchema.index(
  { conversationId: 1 },
  { unique: true, partialFilterExpression: { status: "open", conversationId: { $exists: true } } },
);

export const AccountReport = model<AccountReportDoc>("AccountReport", accountReportSchema);
