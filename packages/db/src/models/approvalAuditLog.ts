import { Schema, model, Types } from "mongoose";
import type { ApprovalStatus } from "./organization.js";

/** `request` is made by an organization admin / account owner; the rest are platform-admin decisions. */
export type ApprovalAction = "request" | "approve" | "reject" | "suspend" | "reinstate";

/**
 * One entry per verification step of an organization or of an individual account
 * (exactly one of organizationId / accountId is set).
 */
export interface ApprovalAuditLogDoc {
  organizationId?: Types.ObjectId;
  accountId?: Types.ObjectId;
  /** The platform admin who decided. Unset for `request`. */
  adminId?: Types.ObjectId;
  /** The user who asked for verification. Set only for `request`. */
  requestedBy?: Types.ObjectId;
  action: ApprovalAction;
  previousStatus: ApprovalStatus;
  newStatus: ApprovalStatus;
  note?: string;
  createdAt: Date;
}

const STATUSES = ["pending", "approved", "rejected", "suspended"];

const approvalAuditLogSchema = new Schema<ApprovalAuditLogDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization" },
    accountId: { type: Schema.Types.ObjectId, ref: "Account" },
    adminId: { type: Schema.Types.ObjectId, ref: "Admin" },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User" },
    action: {
      type: String,
      enum: ["request", "approve", "reject", "suspend", "reinstate"],
      required: true,
    },
    previousStatus: { type: String, enum: STATUSES, required: true },
    newStatus: { type: String, enum: STATUSES, required: true },
    note: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

approvalAuditLogSchema.pre("validate", function (next) {
  if (Boolean(this.organizationId) === Boolean(this.accountId)) {
    return next(new Error("audit log entry needs exactly one of organizationId / accountId"));
  }
  if (this.action === "request" ? !this.requestedBy : !this.adminId) {
    return next(new Error("audit log entry needs the acting user or admin"));
  }
  next();
});

approvalAuditLogSchema.index({ organizationId: 1, createdAt: -1 });
approvalAuditLogSchema.index({ accountId: 1, createdAt: -1 });

export const ApprovalAuditLog = model<ApprovalAuditLogDoc>(
  "ApprovalAuditLog",
  approvalAuditLogSchema,
);
