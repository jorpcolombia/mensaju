import { Schema, model, Types } from "mongoose";
import {
  LANGUAGE_NAMES,
  PLAN_NAMES,
  nameReviewSchema,
  planLimitsSchema,
  type ApprovalStatus,
  type Language,
  type NameReviewDoc,
  type Plan,
  type PlanLimits,
} from "./organization.js";

export type AccountOwnerType = "organization" | "individual";

/** A stretch of a weekday the team answers, in the account's time zone. */
export interface BusinessHoursDoc {
  /** 0 is Sunday. */
  day: number;
  /** "HH:MM", 24 hours. */
  from: string;
  to: string;
}

/** What the account answers on its own when a customer writes. */
export interface AutoRepliesDoc {
  greeting?: { enabled: boolean; text: string };
  away?: { enabled: boolean; text: string };
  /** Outside these the away message goes out; none means always away. */
  hours?: BusinessHoursDoc[];
}

const autoRepliesSchema = new Schema<AutoRepliesDoc>(
  {
    greeting: { type: { enabled: Boolean, text: String }, _id: false },
    away: { type: { enabled: Boolean, text: String }, _id: false },
    hours: {
      type: [new Schema<BusinessHoursDoc>({ day: Number, from: String, to: String }, { _id: false })],
      default: undefined,
    },
  },
  { _id: false },
);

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
   * The name in its public link, /m/<linkName>: "<organization>/<channel>" for the accounts of
   * a verified organization, random for those of one that isn't yet, chosen for individual accounts.
   */
  linkName?: string;
  /** The ones it had before: they still open its link. */
  formerLinkNames?: string[];
  /** ISO code, e.g. "CO". */
  country?: string;
  /** IANA name, e.g. "America/Bogota". */
  timeZone?: string;
  /** What the app is shown in to those who use it. */
  language?: Language;
  websites?: string[];
  /** Individual accounts only: those of an organization follow its `hiddenFromDirectory`. */
  hiddenFromDirectory?: boolean;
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
  /** Unset on the ones from before there were plans, which are free. */
  plan?: Plan;
  /** Agreed with an Enterprise customer. */
  planLimits?: PlanLimits;
  autoReplies?: AutoRepliesDoc;
  /** A name or link waiting for (or refused by) a platform admin. */
  nameReview?: NameReviewDoc;
  /** Brands or words a platform admin let it use, besides its organization's. */
  approvedNameTerms?: string[];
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
    linkName: { type: String, maxlength: 64 },
    formerLinkNames: { type: [{ type: String, maxlength: 64 }], default: undefined },
    country: { type: String, maxlength: 2 },
    timeZone: { type: String, maxlength: 64 },
    language: { type: String, enum: LANGUAGE_NAMES },
    websites: { type: [{ type: String, maxlength: 2048 }], default: undefined },
    hiddenFromDirectory: { type: Boolean },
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
    plan: { type: String, enum: PLAN_NAMES, default: "free" },
    planLimits: { type: planLimitsSchema },
    autoReplies: { type: autoRepliesSchema },
    nameReview: { type: nameReviewSchema },
    approvedNameTerms: { type: [String], default: undefined },
  },
  { timestamps: true },
);

accountSchema.index({ organizationId: 1 });
// The public directory, by name.
accountSchema.index({ name: 1, _id: 1 });
accountSchema.index({ linkName: 1 }, { unique: true, sparse: true });
accountSchema.index({ "nameReview.status": 1, "nameReview.requestedAt": 1 }, { sparse: true });
accountSchema.index({ formerLinkNames: 1 }, { sparse: true });
// A user can own at most one individual account.
accountSchema.index(
  { ownerUserId: 1 },
  { unique: true, partialFilterExpression: { ownerType: "individual" } },
);

export const Account = model<AccountDoc>("Account", accountSchema);
