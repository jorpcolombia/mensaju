import { createClerkClient } from "@clerk/backend";
import { required } from "../env.js";
import { HttpError } from "./httpError.js";

function clerk() {
  return createClerkClient({ secretKey: required("CLERK_SECRET_KEY") });
}

export interface ClerkProfile {
  displayName: string;
  /** First and last name, if they gave one: unlike `displayName`, never their username or email. */
  fullName?: string;
  /** Unset when they never chose a photo (Clerk then serves a generated one). */
  imageUrl?: string;
  /** Lower-cased, *verified* email addresses. */
  emails: string[];
  /** *Verified* phone numbers, in E.164. */
  phones: string[];
}

/** The first and last name Clerk has, or undefined. */
export function fullNameOf(firstName?: string | null, lastName?: string | null): string | undefined {
  return [firstName, lastName].map((part) => part?.trim()).filter(Boolean).join(" ").slice(0, 120) || undefined;
}

/** Display name from the parts Clerk may have: full name, username, then the first email. */
export function pickDisplayName(parts: {
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  email?: string | null;
  fallback: string;
}): string {
  return (
    [parts.firstName, parts.lastName].filter(Boolean).join(" ") ||
    parts.username ||
    parts.email ||
    parts.fallback
  );
}

/** Lower-cased, *verified* email addresses of a Clerk user. */
export async function getVerifiedEmails(clerkUserId: string): Promise<string[]> {
  return (await getClerkProfile(clerkUserId)).emails;
}

/** Name and verified emails of a Clerk user. Throws (with `status` 404) if the user does not exist. */
export async function getClerkProfile(clerkUserId: string): Promise<ClerkProfile> {
  const user = await clerk().users.getUser(clerkUserId);
  const emails = user.emailAddresses
    .filter((e) => e.verification?.status === "verified")
    .map((e) => e.emailAddress.toLowerCase());
  return {
    displayName: pickDisplayName({
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      email: user.emailAddresses[0]?.emailAddress,
      fallback: clerkUserId,
    }),
    fullName: fullNameOf(user.firstName, user.lastName),
    imageUrl: user.hasImage ? user.imageUrl : undefined,
    emails,
    phones: user.phoneNumbers.filter((p) => p.verification?.status === "verified").map((p) => p.phoneNumber),
  };
}

/**
 * The Clerk user whose verified phone this is, or a new one with it. People who enter with a code to
 * their phone get one too, so everyone has the same kind of session and can later open an organization.
 */
export async function clerkUserForPhone(phone: string): Promise<{ id: string; created: boolean }> {
  const { data } = await clerk().users.getUserList({ phoneNumber: [phone], limit: 5 });
  const known = data.find((u) =>
    u.phoneNumbers.some((p) => p.phoneNumber === phone && p.verification?.status === "verified"),
  );
  if (known) return { id: known.id, created: false };
  const user = await clerk().users.createUser({ phoneNumber: [phone], skipPasswordRequirement: true });
  return { id: user.id, created: true };
}

/** A one-time token the web or the app exchange for a Clerk session (the `ticket` strategy). */
export async function createSignInTicket(clerkUserId: string): Promise<string> {
  const { token } = await clerk().signInTokens.createSignInToken({ userId: clerkUserId, expiresInSeconds: 300 });
  return token;
}

/**
 * Makes `phone` the only phone of a Clerk user, verified: we have just checked a code sent to it.
 * Throws `409 phone_in_use` when another Clerk user has it.
 */
export async function replaceClerkPhone(clerkUserId: string, phone: string): Promise<void> {
  const user = await clerk().users.getUser(clerkUserId);
  let kept = user.phoneNumbers.find((p) => p.phoneNumber === phone);
  if (!kept || kept.verification?.status !== "verified") {
    if (kept) await clerk().phoneNumbers.deletePhoneNumber(kept.id);
    try {
      kept = await clerk().phoneNumbers.createPhoneNumber({
        userId: clerkUserId,
        phoneNumber: phone,
        verified: true,
        primary: true,
      });
    } catch (err) {
      const code = (err as { errors?: { code?: string }[] }).errors?.[0]?.code;
      if (code === "form_identifier_exists") throw new HttpError(409, "phone_in_use");
      throw err;
    }
  } else if (user.primaryPhoneNumberId !== kept.id) {
    await clerk().phoneNumbers.updatePhoneNumber(kept.id, { primary: true });
  }
  for (const old of user.phoneNumbers) if (old.id !== kept.id) await clerk().phoneNumbers.deletePhoneNumber(old.id);
}
