import { Schema, model, Types } from "mongoose";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

export interface OrganizationDoc {
  name: string;
  description?: string;
  websiteUrl?: string;
  /** S3 key of the photo; its accounts show it when they have none of their own. */
  avatarKey?: string;
  approvalStatus: ApprovalStatus;
  approvedAt?: Date;
  approvedBy?: Types.ObjectId;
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

const organizationSchema = new Schema<OrganizationDoc>(
  {
    name: { type: String, required: true },
    description: { type: String, maxlength: 1000 },
    websiteUrl: { type: String, maxlength: 2048 },
    avatarKey: { type: String, maxlength: 1024 },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
      required: true,
    },
    approvedAt: { type: Date },
    approvedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    verificationRequestedAt: { type: Date },
    verificationNote: { type: String, maxlength: 2000 },
    decisionNote: { type: String, maxlength: 2000 },
    decidedAt: { type: Date },
  },
  { timestamps: true },
);

organizationSchema.index({ approvalStatus: 1, verificationRequestedAt: -1 });

export const Organization = model<OrganizationDoc>("Organization", organizationSchema);
