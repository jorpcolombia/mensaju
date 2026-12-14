import { Schema, model } from "mongoose";
import { LANGUAGE_NAMES, type Language } from "./organization.js";

export type CustomerAuthProviderName =
  | "clerk"
  | "sms_otp"
  | "whatsapp_otp"
  | "google"
  | "apple";

export interface CustomerAuthProvider {
  provider: CustomerAuthProviderName;
  providerUserId: string;
  linkedAt: Date;
}

export interface CustomerDoc {
  displayName?: string;
  /** The one they last used the app in. */
  language?: Language;
  authProviders: CustomerAuthProvider[];
  /** Unset until the customer has signed in at least once (i.e. shell profiles created by agent outreach). */
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const authProviderSchema = new Schema<CustomerAuthProvider>(
  {
    provider: {
      type: String,
      enum: ["clerk", "sms_otp", "whatsapp_otp", "google", "apple"],
      required: true,
    },
    providerUserId: { type: String, required: true },
    linkedAt: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false },
);

const customerSchema = new Schema<CustomerDoc>(
  {
    displayName: { type: String },
    language: { type: String, enum: LANGUAGE_NAMES },
    authProviders: { type: [authProviderSchema], default: [] },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

// Finds who signs in with Clerk, Google or Apple.
customerSchema.index({ "authProviders.providerUserId": 1, "authProviders.provider": 1 });

export const Customer = model<CustomerDoc>("Customer", customerSchema);
