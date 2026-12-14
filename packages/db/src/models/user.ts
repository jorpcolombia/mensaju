import { Schema, model } from "mongoose";
import { LANGUAGE_NAMES, type Language } from "./organization.js";

/**
 * Local record of a Clerk user. Clerk only handles login; which organizations a
 * user belongs to, and which accounts they can use, lives in our own collections
 * (`organizationMember`, `account`, `accountAccess`).
 */
export interface UserDoc {
  clerkUserId: string;
  displayName: string;
  /** Their Clerk profile photo (unset when they have none); also the photo of their personal account. */
  imageUrl?: string;
  /** The one they last used the app in. */
  language?: Language;
  createdAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    clerkUserId: { type: String, required: true, unique: true },
    displayName: { type: String, required: true },
    imageUrl: { type: String, maxlength: 2048 },
    language: { type: String, enum: LANGUAGE_NAMES },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const User = model<UserDoc>("User", userSchema);
