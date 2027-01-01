import { Router, type NextFunction, type Request, type Response, type Router as ExpressRouter } from "express";
import { Readable } from "node:stream";
import type { HydratedDocument } from "mongoose";
import { Organization, User, type AccountDoc } from "@messages/db";
import {
  accountLinkPath,
  type AccountProfile,
  type AccountProfileResponse,
  type ApiTokenScope,
  type AutoRepliesResponse,
  type UpdateAccountProfileRequest,
  type UpdateAutoRepliesRequest,
} from "@messages/shared-types";
import { resolveRequester } from "../middleware/requester.js";
import { getApprovalStatus } from "../lib/accessControl.js";
import { applyAvatarKey, MAX_AVATAR_BYTES } from "../lib/avatars.js";
import { buildAvatarKey, getObjectStream, putObjectStream } from "../lib/s3.js";
import { applyNameChange } from "../lib/nameReview.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import { updateAccountProfileSchema, updateAutoRepliesSchema } from "../lib/schemas.js";
import { toAutoReplies, updateAutoReplies } from "../lib/autoReplies.js";

/**
 * The profile of an API token's own account: what customers see of it. Only for tokens; people
 * edit it in the account's settings (`/accounts/:id`).
 */
export const accountRouter: ExpressRouter = Router();

accountRouter.use(resolveRequester, (req: Request, res: Response, next: NextFunction) => {
  if (!req.apiToken) return res.status(404).json({ error: "not_found" });
  next();
});

const requireScope = (scope: ApiTokenScope) => (req: Request, res: Response, next: NextFunction) => {
  if (!req.apiToken!.scopes.includes(scope)) return res.status(403).json({ error: "forbidden" });
  next();
};

const PHOTO_PATH = "/api/account/photo";
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

/** A personal account shows its owner's photo, changed where they sign in. */
const requireOwnPhoto = (req: Request, res: Response, next: NextFunction) => {
  if (req.apiAccount!.ownerType === "individual") return res.status(400).json({ error: "photo_of_the_owner" });
  next();
};

/** Where the account's photo comes from: its own, its organization's, or for a personal account its owner's. */
async function photoSource(
  account: HydratedDocument<AccountDoc>,
): Promise<{ key: string; inherited: boolean } | { url: string } | null> {
  if (account.avatarKey) return { key: account.avatarKey, inherited: false };
  if (account.ownerUserId) {
    const owner = await User.findById(account.ownerUserId).select("imageUrl");
    return owner?.imageUrl ? { url: owner.imageUrl } : null;
  }
  const org = account.organizationId
    ? await Organization.findById(account.organizationId).select("avatarKey")
    : null;
  return org?.avatarKey ? { key: org.avatarKey, inherited: true } : null;
}

async function toProfile(account: HydratedDocument<AccountDoc>): Promise<AccountProfile> {
  const id = String(account._id);
  const [photo, approvalStatus] = await Promise.all([photoSource(account), getApprovalStatus(account)]);
  return {
    id,
    name: account.name,
    description: account.description || undefined,
    photoUrl: photo ? PHOTO_PATH : undefined,
    photoInherited: photo && "inherited" in photo && photo.inherited ? true : undefined,
    link: accountLinkPath({ id, linkName: account.linkName }),
    linkName: account.linkName,
    country: account.country,
    timeZone: account.timeZone,
    language: account.language,
    websites: [...(account.websites ?? [])],
    verified: approvalStatus === "approved",
  };
}

accountRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const body: AccountProfileResponse = { account: await toProfile(req.apiAccount!) };
    res.json(body);
  }),
);

accountRouter.patch(
  "/",
  requireScope("profile:write"),
  validateBody(updateAccountProfileSchema),
  asyncHandler(async (req, res) => {
    const { name, description, linkName, country, timeZone, language, websites } =
      req.body as UpdateAccountProfileRequest;
    const account = req.apiAccount!;
    // A name or link with a brand or an insult needs someone with a verified email: a token gets 403 name_needs_review.
    await applyNameChange({ kind: "account", doc: account }, { name, linkName }, null);
    if (description !== undefined) account.description = description;
    if (country !== undefined) account.country = country ?? undefined;
    if (timeZone !== undefined) account.timeZone = timeZone ?? undefined;
    if (language !== undefined) account.language = language ?? undefined;
    if (websites !== undefined) account.websites = websites;
    try {
      await account.save();
    } catch (err) {
      if ((err as { code?: number }).code === 11000) return res.status(409).json({ error: "link_name_taken" });
      throw err;
    }
    const body: AccountProfileResponse = { account: await toProfile(account) };
    res.json(body);
  }),
);

/** What the token's account answers on its own. */
accountRouter.get(
  "/auto-replies",
  asyncHandler(async (req, res) => {
    const body: AutoRepliesResponse = toAutoReplies(req.apiAccount!.autoReplies);
    res.json(body);
  }),
);

accountRouter.put(
  "/auto-replies",
  requireScope("profile:write"),
  validateBody(updateAutoRepliesSchema),
  asyncHandler(async (req, res) => {
    const body: AutoRepliesResponse = await updateAutoReplies(req.apiAccount!, req.body as UpdateAutoRepliesRequest);
    res.json(body);
  }),
);

accountRouter.get(
  "/photo",
  asyncHandler(async (req, res) => {
    const source = await photoSource(req.apiAccount!);
    let body: Readable | undefined;
    let type: string | undefined;
    if (source && "key" in source) {
      const stored = await getObjectStream(source.key);
      body = stored?.body;
      type = stored?.mimeType;
    } else if (source) {
      const answer = await fetch(source.url);
      if (answer.ok && answer.body) {
        body = Readable.fromWeb(answer.body as Parameters<typeof Readable.fromWeb>[0]);
        type = answer.headers.get("content-type") ?? undefined;
      }
    }
    if (!body) return res.status(404).json({ error: "not_found" });
    res.setHeader("Content-Type", type && type.startsWith("image/") && type !== "image/svg+xml" ? type : "image/jpeg");
    res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'");
    res.setHeader("Cache-Control", "private, max-age=300");
    body.on("error", (err) => {
      req.log.error(err, "could not stream the account's photo");
      res.destroy(err);
    });
    body.pipe(res);
  }),
);

/** The body of the request is the photo: JPEG, PNG, WebP or GIF, up to 5 MB. */
accountRouter.put(
  "/photo",
  requireScope("profile:write"),
  requireOwnPhoto,
  asyncHandler(async (req, res) => {
    const account = req.apiAccount!;
    const mimeType = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!PHOTO_TYPES.has(mimeType)) return res.status(400).json({ error: "photo_type_not_allowed" });
    const length = req.headers["content-length"];
    if (!length || !/^\d+$/.test(length)) return res.status(411).json({ error: "length_required" });
    const sizeBytes = Number(length);
    if (sizeBytes === 0 || sizeBytes > MAX_AVATAR_BYTES) return res.status(413).json({ error: "photo_too_large" });

    const key = buildAvatarKey({ ownerId: String(account._id), mimeType });
    await putObjectStream(key, req, { sizeBytes, mimeType });
    await applyAvatarKey(account, key);
    await account.save();
    const body: AccountProfileResponse = { account: await toProfile(account) };
    res.json(body);
  }),
);

/** Takes the account's own photo away: it shows its organization's again, if there is one. */
accountRouter.delete(
  "/photo",
  requireScope("profile:write"),
  requireOwnPhoto,
  asyncHandler(async (req, res) => {
    const account = req.apiAccount!;
    await applyAvatarKey(account, null);
    await account.save();
    const body: AccountProfileResponse = { account: await toProfile(account) };
    res.json(body);
  }),
);
