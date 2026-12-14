import type { HydratedDocument } from "mongoose";
import {
  Account,
  AccountAccess,
  ApiToken,
  ConversationPreference,
  Customer,
  Device,
  OrganizationMember,
  StickerFavorite,
  User,
} from "@messages/db";
import type { UserDoc } from "@messages/db";
import { getClerkProfile, type ClerkProfile } from "./clerkUsers.js";

/**
 * Returns the local `users` doc for a Clerk user, creating it on first sight. The Clerk
 * `user.created` webhook normally does this, but it can be missing (not configured yet,
 * delivered late, user older than the webhook), and a signed-in user must never be locked
 * out by that. Returns null when Clerk says the user does not exist (e.g. a session token
 * that outlived a deleted account), so a deleted user is not resurrected.
 */
export async function ensureUser(clerkUserId: string): Promise<HydratedDocument<UserDoc> | null> {
  const existing = await User.findOne({ clerkUserId });
  if (existing) return existing;

  let profile: Pick<ClerkProfile, "displayName" | "imageUrl"> = { displayName: clerkUserId };
  try {
    profile = await getClerkProfile(clerkUserId);
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null;
    // Clerk unreachable: create the record with a placeholder name; user.updated fixes it later.
  }

  try {
    return await User.findOneAndUpdate(
      { clerkUserId },
      { $setOnInsert: { clerkUserId, displayName: profile.displayName, imageUrl: profile.imageUrl } },
      { upsert: true, new: true },
    );
  } catch (err) {
    // Lost a race with the webhook or a parallel request.
    if ((err as { code?: number }).code === 11000) return User.findOne({ clerkUserId });
    throw err;
  }
}

/** Copies the name and photo Clerk has now. `user.updated` does the same, but arrives later or not at all. */
export async function syncUser(user: HydratedDocument<UserDoc>): Promise<void> {
  const { displayName, imageUrl } = await getClerkProfile(user.clerkUserId);
  user.displayName = displayName;
  user.imageUrl = imageUrl;
  await user.save();
}

/**
 * Cleans up after a Clerk user was deleted: they leave every organization (an organization
 * never ends up admin-less while it still has members: the longest-standing member is
 * promoted), their grants and devices go, and their personal account is suspended with its
 * API tokens revoked. Conversations and messages are kept for the customers' history.
 */
export async function removeUser(clerkUserId: string): Promise<void> {
  // As a customer they keep their conversations, which their phone leads to if they come back.
  await Customer.updateOne(
    { authProviders: { $elemMatch: { provider: "clerk", providerUserId: clerkUserId } } },
    { $pull: { authProviders: { provider: "clerk", providerUserId: clerkUserId } } },
  );

  const user = await User.findOne({ clerkUserId });
  if (!user) return;

  const memberships = await OrganizationMember.find({ userId: user._id });
  for (const m of memberships) {
    if (m.role !== "admin") continue;
    const otherAdmins = await OrganizationMember.countDocuments({
      organizationId: m.organizationId,
      role: "admin",
      userId: { $ne: user._id },
    });
    if (otherAdmins > 0) continue;
    const successor = await OrganizationMember.findOne({
      organizationId: m.organizationId,
      userId: { $ne: user._id },
    }).sort({ createdAt: 1 });
    if (successor) {
      successor.role = "admin";
      await successor.save();
    }
  }
  await OrganizationMember.deleteMany({ userId: user._id });
  await AccountAccess.deleteMany({ userId: user._id });
  await Device.deleteMany({ ownerType: "user", ownerId: user._id });
  await StickerFavorite.deleteMany({ ownerType: "user", ownerId: user._id });
  await ConversationPreference.deleteMany({ ownerType: "user", ownerId: user._id });

  const own = await Account.findOne({ ownerType: "individual", ownerUserId: user._id });
  if (own) {
    await ApiToken.updateMany(
      { accountId: own._id, revokedAt: { $exists: false } },
      { revokedAt: new Date() },
    );
    own.approvalStatus = "suspended";
    await own.save();
  }
  await user.deleteOne();
}
