import { Schema, model } from "mongoose";

/**
 * Local record of a Clerk user. Clerk only handles login; which organizations a
 * user belongs to, and which accounts they can use, lives in our own collections
 * (`organizationMember`, `account`, `accountAccess`).
 */
export interface UserDoc {
  clerkUserId: string;
  displayName: string;
  createdAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    clerkUserId: { type: String, required: true, unique: true },
    displayName: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const User = model<UserDoc>("User", userSchema);
