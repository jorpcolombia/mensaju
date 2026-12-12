import type { HydratedDocument } from "mongoose";
import type { AccountDoc } from "@messages/db";
import type { Account, MyAccount } from "@messages/shared-types";
import { getApprovalStatuses, type AccountAccessInfo } from "./accessControl.js";
import { presignDownload } from "./s3.js";

const AVATAR_URL_TTL_SECONDS = 60 * 60;

export async function avatarUrlFor(account: Pick<AccountDoc, "avatarKey">): Promise<string | undefined> {
  if (!account.avatarKey) return undefined;
  try {
    return await presignDownload(account.avatarKey, AVATAR_URL_TTL_SECONDS);
  } catch {
    // A storage hiccup must not break account listings; the photo just won't show.
    return undefined;
  }
}

/** Builds account DTOs with their effective approval status and a fresh photo URL. */
export async function toAccountDtos(accounts: HydratedDocument<AccountDoc>[]): Promise<Account[]> {
  const [statuses, avatars] = await Promise.all([
    getApprovalStatuses(accounts),
    Promise.all(accounts.map(avatarUrlFor)),
  ]);
  return accounts.map((a, i) => ({
    id: String(a._id),
    ownerType: a.ownerType,
    organizationId: a.organizationId ? String(a.organizationId) : undefined,
    ownerUserId: a.ownerUserId ? String(a.ownerUserId) : undefined,
    name: a.name,
    description: a.description,
    avatarUrl: avatars[i],
    approvalStatus: statuses[i]!,
    verificationRequestedAt: a.verificationRequestedAt?.toISOString(),
    verificationNote: a.verificationNote,
    decisionNote: a.decisionNote,
    decidedAt: a.decidedAt?.toISOString(),
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  }));
}

export async function toMyAccountDtos(
  entries: { account: HydratedDocument<AccountDoc>; access: AccountAccessInfo }[],
): Promise<MyAccount[]> {
  const dtos = await toAccountDtos(entries.map((e) => e.account));
  return dtos.map((dto, i) => ({
    ...dto,
    permissions: entries[i]!.access.permissions,
    canManage: entries[i]!.access.canManage,
  }));
}
