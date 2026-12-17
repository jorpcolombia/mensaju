import { Schema, model, type Types } from "mongoose";

/**
 * A customer opening the conversation from an account's public link, with what the link carried:
 * a message left written and the campaign's UTMs. The account's API lists them.
 */
export interface LinkVisitDoc {
  accountId: Types.ObjectId;
  conversationId: Types.ObjectId;
  customerId: Types.ObjectId;
  link?: string;
  text?: string;
  utm?: { source?: string; medium?: string; campaign?: string; term?: string; content?: string };
  createdAt: Date;
}

const utmSchema = new Schema(
  {
    source: { type: String, maxlength: 200 },
    medium: { type: String, maxlength: 200 },
    campaign: { type: String, maxlength: 200 },
    term: { type: String, maxlength: 200 },
    content: { type: String, maxlength: 200 },
  },
  { _id: false },
);

const linkVisitSchema = new Schema<LinkVisitDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    link: { type: String, maxlength: 100 },
    text: { type: String, maxlength: 4096 },
    utm: { type: utmSchema, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// The account's visits, newest first; filtered by campaign too.
linkVisitSchema.index({ accountId: 1, _id: -1 });
linkVisitSchema.index({ accountId: 1, "utm.campaign": 1, _id: -1 });
// One conversation's, and removing them with it.
linkVisitSchema.index({ conversationId: 1, _id: -1 });

export const LinkVisit = model<LinkVisitDoc>("LinkVisit", linkVisitSchema);
