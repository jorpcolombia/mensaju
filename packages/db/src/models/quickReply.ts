import { Schema, model, Types } from "mongoose";

/** A text an account's team writes often, called with "/" and its shortcut. */
export interface QuickReplyDoc {
  accountId: Types.ObjectId;
  /** Lowercase letters, digits, "-" and "_". */
  shortcut: string;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

const quickReplySchema = new Schema<QuickReplyDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    shortcut: { type: String, required: true },
    text: { type: String, required: true },
  },
  { timestamps: true },
);
quickReplySchema.index({ accountId: 1, shortcut: 1 }, { unique: true });

export const QuickReply = model<QuickReplyDoc>("QuickReply", quickReplySchema);
