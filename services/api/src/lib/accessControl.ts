import type { HydratedDocument, Types } from "mongoose";
import {
  Account,
  AccountAccess,
  Organization,
  OrganizationMember,
  type AccountDoc,
  type ApprovalStatus,
} from "@messages/db";
import { ACCOUNT_PERMISSIONS, type AccountPermission } from "@messages/shared-types";

type AccountHydrated = HydratedDocument<AccountDoc>;
type Id = Types.ObjectId | string;

export interface AccountAccessInfo {
  permissions: AccountPermission[];
  /** Edit the profile, manage who has access, manage API tokens. */
  canManage: boolean;
}

const ALL: AccountPermission[] = [...ACCOUNT_PERMISSIONS];

/**
 * What a signed-in user may do on an account, or null when they have no access.
 *
 * - Individual account: only its owner, with every permission.
 * - Organization account: organization admins get everything; plain members get exactly
 *   the permissions they were granted on that account (none means no access).
 */
export async function getUserAccountAccess(
  userId: Id,
  account: Pick<AccountDoc, "ownerType" | "organizationId" | "ownerUserId">,
  accountId: Id,
): Promise<AccountAccessInfo | null> {
  if (account.ownerType === "individual") {
    return String(account.ownerUserId) === String(userId)
      ? { permissions: [...ALL], canManage: true }
      : null;
  }
  const membership = await OrganizationMember.findOne({
    organizationId: account.organizationId,
    userId,
  });
  if (!membership) return null;
  if (membership.role === "admin") return { permissions: [...ALL], canManage: true };

  const grant = await AccountAccess.findOne({ accountId, userId });
  if (!grant || grant.permissions.length === 0) return null;
  return { permissions: [...grant.permissions], canManage: false };
}

/** Every account a user can reach, with their permissions on each. */
export async function listUserAccounts(
  userId: Id,
): Promise<{ account: AccountHydrated; access: AccountAccessInfo }[]> {
  const result = new Map<string, { account: AccountHydrated; access: AccountAccessInfo }>();

  // Two round trips to the database instead of five: each one costs as much as the query.
  const [own, memberships, allGrants] = await Promise.all([
    Account.findOne({ ownerType: "individual", ownerUserId: userId }),
    OrganizationMember.find({ userId }),
    AccountAccess.find({ userId }),
  ]);
  if (own) result.set(String(own._id), { account: own, access: { permissions: [...ALL], canManage: true } });

  const adminOrgIds = memberships.filter((m) => m.role === "admin").map((m) => m.organizationId);
  const memberOrgIds = new Set(memberships.map((m) => String(m.organizationId)));
  const grants = allGrants.filter((g) => g.permissions.length > 0);

  const [adminAccounts, grantedAccounts] = await Promise.all([
    adminOrgIds.length ? Account.find({ organizationId: { $in: adminOrgIds } }) : [],
    grants.length ? Account.find({ _id: { $in: grants.map((g) => g.accountId) } }) : [],
  ]);
  for (const account of adminAccounts) {
    result.set(String(account._id), { account, access: { permissions: [...ALL], canManage: true } });
  }

  if (grants.length) {
    const byId = new Map(grantedAccounts.map((a) => [String(a._id), a]));
    for (const grant of grants) {
      const account = byId.get(String(grant.accountId));
      // Ignore stale grants for accounts that are gone or whose organization the user left.
      if (!account || !account.organizationId) continue;
      if (!memberOrgIds.has(String(account.organizationId))) continue;
      if (result.has(String(account._id))) continue; // already full access as an admin
      result.set(String(account._id), {
        account,
        access: { permissions: [...grant.permissions], canManage: false },
      });
    }
  }

  return [...result.values()].sort((a, b) => a.account.name.localeCompare(b.account.name));
}

/** Ids of the users who may read an account's messages (push notification recipients). */
export async function listUserIdsWithReadAccess(account: AccountHydrated): Promise<string[]> {
  if (account.ownerType === "individual") {
    return account.ownerUserId ? [String(account.ownerUserId)] : [];
  }
  const members = await OrganizationMember.find({ organizationId: account.organizationId });
  const roleByUser = new Map(members.map((m) => [String(m.userId), m.role]));
  const ids = new Set(members.filter((m) => m.role === "admin").map((m) => String(m.userId)));

  const grants = await AccountAccess.find({
    accountId: account._id,
    permissions: "messages:read",
  });
  for (const grant of grants) {
    if (roleByUser.has(String(grant.userId))) ids.add(String(grant.userId));
  }
  return [...ids];
}

/**
 * Effective approval status per account. Organization accounts inherit their
 * organization's status; an individual account carries its own.
 */
export async function getApprovalStatuses(
  accounts: Pick<AccountDoc, "ownerType" | "organizationId" | "approvalStatus">[],
): Promise<(ApprovalStatus)[]> {
  const orgIds = [
    ...new Set(accounts.filter((a) => a.organizationId).map((a) => String(a.organizationId))),
  ];
  const orgs = orgIds.length
    ? await Organization.find({ _id: { $in: orgIds } }).select("approvalStatus")
    : [];
  const statusByOrg = new Map(orgs.map((o) => [String(o._id), o.approvalStatus]));
  return accounts.map((a) =>
    a.ownerType === "organization"
      ? (statusByOrg.get(String(a.organizationId)) ?? "rejected")
      : a.approvalStatus,
  );
}

export async function getApprovalStatus(
  account: Pick<AccountDoc, "ownerType" | "organizationId" | "approvalStatus">,
): Promise<ApprovalStatus> {
  return (await getApprovalStatuses([account]))[0]!;
}

/** Key for the "unapproved senders get 20 messages/hour" counter: the org overall, or the individual account. */
export function rateLimitScope(
  account: Pick<AccountDoc, "ownerType" | "organizationId"> & { _id: Id },
): string {
  return account.ownerType === "organization"
    ? `org:${account.organizationId}`
    : `account:${account._id}`;
}

export function isBlockedStatus(status: ApprovalStatus): boolean {
  return status === "suspended" || status === "rejected";
}
