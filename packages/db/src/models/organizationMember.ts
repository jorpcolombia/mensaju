import { Schema, model, Types } from "mongoose";

/** An organization can have one or more admins; everyone else is a plain member. */
export type OrgRole = "admin" | "member";

export interface OrganizationMemberDoc {
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  role: OrgRole;
  createdAt: Date;
}

const organizationMemberSchema = new Schema<OrganizationMemberDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["admin", "member"], default: "member", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

organizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
organizationMemberSchema.index({ userId: 1 });

export const OrganizationMember = model<OrganizationMemberDoc>(
  "OrganizationMember",
  organizationMemberSchema,
);
