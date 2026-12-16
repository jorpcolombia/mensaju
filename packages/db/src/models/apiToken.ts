import { Schema, model, Types } from "mongoose";
import { ACCOUNT_PERMISSIONS } from "./accountAccess.js";

/** What a token may do: what a member may do on its account, or edit the account's profile. */
export const API_TOKEN_SCOPES = [...ACCOUNT_PERMISSIONS, "profile:write"] as const;
export type ApiTokenScope = (typeof API_TOKEN_SCOPES)[number];

/**
 * A long-lived credential for server-to-server use of one account. Only a SHA-256 hash
 * of the secret is stored; the plaintext is shown once, at creation.
 */
export interface ApiTokenDoc {
  accountId: Types.ObjectId;
  name: string;
  /** First characters of the secret, to recognise a token in lists. */
  prefix: string;
  tokenHash: string;
  scopes: ApiTokenScope[];
  createdBy: Types.ObjectId;
  lastUsedAt?: Date;
  expiresAt?: Date;
  revokedAt?: Date;
  createdAt: Date;
}

const apiTokenSchema = new Schema<ApiTokenDoc>(
  {
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    name: { type: String, required: true, maxlength: 100 },
    prefix: { type: String, required: true },
    tokenHash: { type: String, required: true, unique: true },
    scopes: { type: [{ type: String, enum: API_TOKEN_SCOPES }], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    lastUsedAt: { type: Date },
    expiresAt: { type: Date },
    revokedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

apiTokenSchema.index({ accountId: 1, createdAt: -1 });

export const ApiToken = model<ApiTokenDoc>("ApiToken", apiTokenSchema);
