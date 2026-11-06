import { Schema, model, Types } from "mongoose";

/** What a user (or API token) may do on an account. */
export const ACCOUNT_PERMISSIONS = ["messages:read", "messages:send"] as const;
export type AccountPermission = (typeof ACCOUNT_PERMISSIONS)[number];

/**
 * Grants a non-admin organization member access to one account of that organization.
 * Organization admins implicitly have every permission on every account of their
 * organization and need no grant.
 */
export interface AccountAccessDoc {
  accountId: Types.ObjectId;
  userId: Types.ObjectId;
  permissions: AccountPermission[];
  createdAt: Date;
  updatedAt: Date;
}

const accountAccessSchema = new Schema<AccountAccessDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    permissions: { type: [{ type: String, enum: ACCOUNT_PERMISSIONS }], default: [] },
  },
  { timestamps: true },
);

accountAccessSchema.index({ accountId: 1, userId: 1 }, { unique: true });
accountAccessSchema.index({ userId: 1 });

export const AccountAccess = model<AccountAccessDoc>("AccountAccess", accountAccessSchema);
