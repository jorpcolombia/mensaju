import { Schema, model, Types } from "mongoose";
import type { ApprovalStatus } from "./organization.js";

export type AccountOwnerType = "organization" | "individual";

/**
 * An account is the sender identity customers talk to (name, photo, description).
 * It belongs either to an organization (which can have many accounts, managed by the
 * organization's admins) or to a single individual user.
 */
export interface AccountDoc {
  ownerType: AccountOwnerType;
  /** Set when ownerType is "organization". */
  organizationId?: Types.ObjectId;
  /** Set when ownerType is "individual": the only user who can access the account. */
  ownerUserId?: Types.ObjectId;
  name: string;
  description?: string;
  /** S3 key of the profile photo. */
  avatarKey?: string;
  /**
   * Only meaningful for individual accounts. Organization accounts are approved
   * through their organization, so this is ignored for them.
   */
  approvalStatus: ApprovalStatus;
  /** Set while a verification request waits for a platform admin; cleared when decided. */
  verificationRequestedAt?: Date;
  /** What the requester told the reviewers. */
  verificationNote?: string;
  /** The reviewer note of the latest admin decision, shown back to the owner. */
  decisionNote?: string;
  decidedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const accountSchema = new Schema<AccountDoc>(
  {
    ownerType: { type: String, enum: ["organization", "individual"], required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization" },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, maxlength: 200 },
    description: { type: String, maxlength: 1000 },
    avatarKey: { type: String, maxlength: 1024 },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
      required: true,
    },
    verificationRequestedAt: { type: Date },
    verificationNote: { type: String, maxlength: 2000 },
    decisionNote: { type: String, maxlength: 2000 },
    decidedAt: { type: Date },
  },
  { timestamps: true },
);

accountSchema.index({ organizationId: 1 });
// A user can own at most one individual account.
accountSchema.index(
  { ownerUserId: 1 },
  { unique: true, partialFilterExpression: { ownerType: "individual" } },
);

export const Account = model<AccountDoc>("Account", accountSchema);
