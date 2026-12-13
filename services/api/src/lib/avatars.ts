import { Organization, type AccountDoc } from "@messages/db";
import type { PresignAvatarRequest, PresignAvatarResponse } from "@messages/shared-types";
import { HttpError } from "./httpError.js";
import { avatarKeyPrefix, buildAvatarKey, getObjectSize, presignDownload, presignUpload } from "./s3.js";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const AVATAR_URL_TTL_SECONDS = 60 * 60;

/** Profile photos belong to an account or an organization; `ownerId` is the id of either. */
export async function presignAvatar(ownerId: string, req: PresignAvatarRequest): Promise<PresignAvatarResponse> {
  if (req.sizeBytes > MAX_AVATAR_BYTES) throw new HttpError(413, "avatar_too_large");
  const s3Key = buildAvatarKey({ ownerId, mimeType: req.mimeType });
  return {
    uploadUrl: await presignUpload(s3Key, req.mimeType),
    s3Key,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  };
}

/** Sets (or, with null, removes) the photo on an unsaved document; undefined leaves it alone. */
export async function applyAvatarKey(
  doc: { _id: unknown; avatarKey?: string },
  avatarKey: string | null | undefined,
): Promise<void> {
  if (avatarKey === undefined) return;
  if (avatarKey === null) {
    doc.avatarKey = undefined;
    return;
  }
  // The photo must be an object uploaded through this owner's presign, not an arbitrary key.
  if (!avatarKey.startsWith(avatarKeyPrefix(String(doc._id))) || avatarKey.includes("..")) {
    throw new HttpError(400, "avatar_key_mismatch");
  }
  // Trust the stored object size, not the one declared to get the upload URL.
  const size = await getObjectSize(avatarKey);
  if (size === null) throw new HttpError(400, "avatar_not_uploaded");
  if (size > MAX_AVATAR_BYTES) throw new HttpError(413, "avatar_too_large");
  doc.avatarKey = avatarKey;
}

export async function avatarUrlFor(owner: { avatarKey?: string }): Promise<string | undefined> {
  if (!owner.avatarKey) return undefined;
  try {
    return await presignDownload(owner.avatarKey, AVATAR_URL_TTL_SECONDS);
  } catch {
    // A storage hiccup must not break listings; the photo just won't show.
    return undefined;
  }
}

/** The photo of each account; organization accounts without one show their organization's. */
export async function accountAvatars(
  accounts: Pick<AccountDoc, "avatarKey" | "organizationId">[],
): Promise<{ url?: string; inherited: boolean }[]> {
  const orgIds = [
    ...new Set(accounts.filter((a) => !a.avatarKey && a.organizationId).map((a) => String(a.organizationId))),
  ];
  const orgs = orgIds.length
    ? await Organization.find({ _id: { $in: orgIds }, avatarKey: { $exists: true } }).select("avatarKey")
    : [];
  const orgById = new Map(orgs.map((o) => [String(o._id), o]));
  return Promise.all(
    accounts.map(async (a) => {
      const org = a.avatarKey ? undefined : orgById.get(String(a.organizationId));
      return { url: await avatarUrlFor(org ?? a), inherited: Boolean(org) };
    }),
  );
}
