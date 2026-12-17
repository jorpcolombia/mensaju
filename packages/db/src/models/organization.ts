import { Schema, model, Types } from "mongoose";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

/** What the app, its emails and its notifications can be shown in. */
export type Language = "es" | "en" | "pt";
export const LANGUAGE_NAMES: Language[] = ["es", "en", "pt"];

export type Plan = "free" | "premium" | "enterprise";
export const PLAN_NAMES: Plan[] = ["free", "premium", "enterprise"];
/** A missing number means there is no limit. */
export interface PlanLimits {
  contactsPerMonth?: number;
  messagesPerDay?: number;
  broadcastMembers?: number;
}

export interface OrganizationDoc {
  name: string;
  description?: string;
  websites?: string[];
  /** The only one, from before there could be several. Read through `websitesOf`. */
  websiteUrl?: string;
  /** S3 key of the photo; its accounts show it when they have none of their own. */
  avatarKey?: string;
  /** The first part of its accounts' links, /m/<linkName>/<channel>. Set once it is verified. */
  linkName?: string;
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
  /** Unset on the ones from before there were plans, which are free. */
  plan?: Plan;
  /** Agreed with an Enterprise customer. */
  planLimits?: PlanLimits;
  /** What the app is shown in to its team, and its accounts speak unless they choose another. */
  language?: Language;
  createdAt: Date;
  updatedAt: Date;
}

export const planLimitsSchema = new Schema<PlanLimits>(
  {
    contactsPerMonth: { type: Number, min: 1 },
    messagesPerDay: { type: Number, min: 1 },
    broadcastMembers: { type: Number, min: 1, max: 1000 },
  },
  { _id: false },
);

const organizationSchema = new Schema<OrganizationDoc>(
  {
    name: { type: String, required: true },
    description: { type: String, maxlength: 1000 },
    websites: { type: [{ type: String, maxlength: 2048 }], default: undefined },
    websiteUrl: { type: String, maxlength: 2048 },
    avatarKey: { type: String, maxlength: 1024 },
    linkName: { type: String, maxlength: 30 },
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
    plan: { type: String, enum: PLAN_NAMES, default: "free" },
    planLimits: { type: planLimitsSchema },
    language: { type: String, enum: LANGUAGE_NAMES },
  },
  { timestamps: true },
);

organizationSchema.index({ approvalStatus: 1, verificationRequestedAt: -1 });
organizationSchema.index({ linkName: 1 }, { unique: true, sparse: true });

export const Organization = model<OrganizationDoc>("Organization", organizationSchema);
