import type { HydratedDocument } from "mongoose";
import type { AccountDoc } from "@messages/db";
import type { Account, MyAccount } from "@messages/shared-types";
import { getApprovalStatuses, type AccountAccessInfo } from "./accessControl.js";
import { accountAvatars } from "./avatars.js";
import { toNameReviewDto } from "./dto.js";

/** Builds account DTOs with their effective approval status and a fresh photo URL. */
export async function toAccountDtos(accounts: HydratedDocument<AccountDoc>[]): Promise<Account[]> {
  const [statuses, avatars] = await Promise.all([
    getApprovalStatuses(accounts),
    accountAvatars(accounts),
  ]);
  return accounts.map((a, i) => ({
    id: String(a._id),
    ownerType: a.ownerType,
    organizationId: a.organizationId ? String(a.organizationId) : undefined,
    ownerUserId: a.ownerUserId ? String(a.ownerUserId) : undefined,
    name: a.name,
    description: a.description,
    linkName: a.linkName,
    country: a.country,
    timeZone: a.timeZone,
    language: a.language,
    websites: [...(a.websites ?? [])],
    inDirectory: a.ownerType === "individual" ? Boolean(a.showInDirectory) : undefined,
    avatarUrl: avatars[i]!.url,
    avatarInherited: avatars[i]!.inherited || undefined,
    approvalStatus: statuses[i]!,
    verificationRequestedAt: a.verificationRequestedAt?.toISOString(),
    verificationNote: a.verificationNote,
    decisionNote: a.decisionNote,
    decidedAt: a.decidedAt?.toISOString(),
    nameReview: toNameReviewDto(a.nameReview),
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
