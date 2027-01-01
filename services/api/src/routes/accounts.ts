import { Router, type Router as ExpressRouter } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  Account,
  AccountAccess,
  ApiToken,
  Organization,
  Webhook,
  WebhookDelivery,
  OrganizationMember,
  User,
} from "@messages/db";
import type {
  AccountLinkResponse,
  AutoRepliesResponse,
  CreateAccountRequest,
  CreateAccountResponse,
  CreateApiTokenRequest,
  CreateApiTokenResponse,
  CreateWebhookRequest,
  CreateWebhookResponse,
  ListWebhookDeliveriesResponse,
  ListWebhooksResponse,
  UpdateWebhookRequest,
  WebhookPayload,
  WebhookResponse,
  GetAccountResponse,
  LinkNameCheckResponse,
  ListAccountAccessResponse,
  ListAccountDirectoryResponse,
  ListApiTokensResponse,
  PlanResponse,
  PresignAvatarRequest,
  RequestAccountVerificationResponse,
  RequestVerificationRequest,
  SetAccountAccessRequest,
  UpdateAccountRequest,
  UpdateAccountResponse,
  UpdateApiTokenRequest,
  UpdateAutoRepliesRequest,
} from "@messages/shared-types";
import { ACCOUNT_PERMISSIONS, MAX_WEBHOOKS_PER_ACCOUNT } from "@messages/shared-types";
import { randomUUID } from "node:crypto";
import { generateWebhookSecret, sendToWebhook, toWebhookDeliveryDto, toWebhookDto } from "../lib/webhooks.js";
import { webhookUrlProblem } from "../lib/webhookTransport.js";
import { requireOrgSession } from "../middleware/auth.js";
import { loadUser } from "../middleware/userContext.js";
import { loadAccount } from "../middleware/accountContext.js";
import { toAutoReplies, updateAutoReplies } from "../lib/autoReplies.js";
import { isBlockedStatus } from "../lib/accessControl.js";
import { searchPattern } from "../lib/conversationSearch.js";
import { HttpError } from "../lib/httpError.js";
import { toAccountDtos } from "../lib/accountPresenter.js";
import { generateApiTokenSecret } from "../lib/apiTokens.js";
import { toApiTokenDto, websitesOf } from "../lib/dto.js";
import { accountLanguage } from "../lib/language.js";
import { planStatus } from "../lib/plans.js";
import { requestVerification } from "../lib/verification.js";
import { applyAvatarKey, assertUploadsPhoto, presignAvatar } from "../lib/avatars.js";
import { checkLinkName, findAccountByLink } from "../lib/accountLinks.js";
import { announceNameReview, applyNameChange, provisionalName, reviewForNewName } from "../lib/nameReview.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  createAccountSchema,
  createApiTokenSchema,
  createWebhookSchema,
  presignAvatarSchema,
  requestVerificationSchema,
  setAccountAccessSchema,
  updateAccountSchema,
  updateAutoRepliesSchema,
  updateApiTokenSchema,
  updateWebhookSchema,
} from "../lib/schemas.js";

export const accountsRouter: ExpressRouter = Router();

const MAX_ACTIVE_TOKENS_PER_ACCOUNT = 50;
/** As many as the directory showed in one go before it had pages, so the apps miss nothing. */
const MAX_DIRECTORY_PAGE = 500;

/**
 * Browsable directory of approved accounts customers can start a conversation with: the
 * accounts of approved organizations plus approved individual accounts, except those that chose
 * to stay out (`hiddenFromDirectory`). Public, and it must the authenticated "/:id" routes.
 */
const directoryQuerySchema = z.object({
  /** The `nextCursor` of the page before. */
  cursor: z.string().max(400).optional(),
  /** In the name or the description. */
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_DIRECTORY_PAGE).default(MAX_DIRECTORY_PAGE),
});

/** Where a page of the directory ends: the name and id of its last account, in base64url JSON. */
function directoryCursor(cursor: string | undefined): { name: string; id: Types.ObjectId } | undefined {
  if (!cursor) return undefined;
  try {
    const [name, id] = JSON.parse(Buffer.from(cursor, "base64url").toString()) as unknown[];
    if (typeof name === "string" && typeof id === "string" && Types.ObjectId.isValid(id)) {
      return { name, id: new Types.ObjectId(id) };
    }
  } catch {
    // Falls through to the error below.
  }
  throw new HttpError(400, "invalid_request");
}

accountsRouter.get(
  "/directory",
  asyncHandler(async (req, res) => {
    const { cursor, q, limit } = directoryQuerySchema.parse(req.query);
    const after = directoryCursor(cursor);
    const wanted = q && { $regex: searchPattern(q), $options: "i" };
    // Each organization account's organization is looked up by its id (indexed), page by page,
    // never by listing every approved organization.
    const found = await Account.aggregate<{ _id: Types.ObjectId; name: string }>([
      {
        $match: {
          $and: [
            {
              $or: [
                { ownerType: "organization" },
                { ownerType: "individual", approvalStatus: "approved", hiddenFromDirectory: { $ne: true } },
              ],
            },
            wanted ? { $or: [{ name: wanted }, { description: wanted }] } : {},
            after ? { $or: [{ name: { $gt: after.name } }, { name: after.name, _id: { $gt: after.id } }] } : {},
          ],
        },
      },
      { $sort: { name: 1, _id: 1 } },
      {
        $lookup: {
          from: Organization.collection.name,
          localField: "organizationId",
          foreignField: "_id",
          pipeline: [
            { $match: { approvalStatus: "approved", hiddenFromDirectory: { $ne: true } } },
            { $project: { _id: 1 } },
          ],
          as: "listedOrganization",
        },
      },
      { $match: { $or: [{ ownerType: "individual" }, { "listedOrganization.0": { $exists: true } }] } },
      { $limit: limit + 1 },
      { $project: { _id: 1, name: 1 } },
    ]);
    const page = found.slice(0, limit);
    const docs = await Account.find({ _id: { $in: page.map((a) => a._id) } });
    const byId = new Map(docs.map((d) => [String(d._id), d]));
    const accounts = page.flatMap((a) => byId.get(String(a._id)) ?? []);

    const dtos = await toAccountDtos(accounts);
    const last = page.at(-1);
    const body: ListAccountDirectoryResponse = {
      accounts: dtos.map((a) => ({
        id: a.id,
        name: a.name,
        description: a.description,
        avatarUrl: a.avatarUrl,
        linkName: a.linkName,
      })),
      nextCursor:
        found.length > limit && last
          ? Buffer.from(JSON.stringify([last.name, String(last._id)])).toString("base64url")
          : undefined,
    };
    res.json(body);
  }),
);

/**
 * Who is behind a public link: by its name ("<organization>/<channel>" for a verified
 * organization's accounts), a name it had before, or the account's id. Public, like the directory,
 * but unverified accounts open too: whoever has the link got it from them, and is told they are not verified.
 */
accountsRouter.get(
  ["/link/:name", "/link/:organization/:channel"],
  asyncHandler(async (req, res) => {
    const { name: one, organization: prefix, channel } = req.params as Record<string, string | undefined>;
    const name = (prefix ? `${prefix}/${channel}` : one!).toLowerCase();
    const account = await findAccountByLink(name);
    const [dto] = account ? await toAccountDtos([account]) : [];
    if (!dto || isBlockedStatus(dto.approvalStatus)) return res.status(404).json({ error: "not_found" });
    const { id, name: accountName, description, avatarUrl, linkName, country, timeZone, language, approvalStatus } = dto;
    const organization =
      !dto.websites.length && dto.organizationId
        ? await Organization.findById(dto.organizationId).select("websites websiteUrl")
        : null;
    const body: AccountLinkResponse = {
      account: {
        id,
        name: accountName,
        description,
        avatarUrl,
        linkName,
        country,
        timeZone,
        language: language ?? (await accountLanguage(account!)),
        websites: organization ? websitesOf(organization) : dto.websites,
        verified: approvalStatus === "approved",
      },
    };
    res.json(body);
  }),
);

accountsRouter.use(requireOrgSession(), loadUser);

/** Creates the caller's personal (individual) account. Each user can have only one. */
accountsRouter.post(
  "/individual",
  validateBody(createAccountSchema),
  asyncHandler(async (req, res) => {
    const { name, description } = req.body as CreateAccountRequest;
    if (await Account.exists({ ownerType: "individual", ownerUserId: req.user!._id })) {
      return res.status(409).json({ error: "individual_account_exists" });
    }
    // A brand or an insult waits for a platform admin; meanwhile it goes by a provisional name.
    const nameReview = await reviewForNewName(name, { userId: req.user!._id, clerkUserId: req.clerkUserId! });
    try {
      const account = await Account.create({
        ownerType: "individual",
        ownerUserId: req.user!._id,
        name: nameReview ? provisionalName("account", req.user!.language) : name,
        description,
        nameReview,
      });
      if (nameReview) await announceNameReview({ kind: "account", doc: account });
      const [dto] = await toAccountDtos([account]);
      const body: CreateAccountResponse = {
        account: { ...dto!, permissions: [...ACCOUNT_PERMISSIONS], canManage: true },
      };
      res.status(201).json(body);
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        return res.status(409).json({ error: "individual_account_exists" });
      }
      throw err;
    }
  }),
);

accountsRouter.get(
  "/:id",
  loadAccount(),
  asyncHandler(async (req, res) => {
    const [dto] = await toAccountDtos([req.account!]);
    const body: GetAccountResponse = {
      account: { ...dto!, ...req.accountAccess! },
    };
    res.json(body);
  }),
);

/** Edits the profile: name, description, photo, public link, country, time zone, language and websites. */
accountsRouter.patch(
  "/:id",
  loadAccount({ manage: true }),
  validateBody(updateAccountSchema),
  asyncHandler(async (req, res) => {
    const { name, description, avatarKey, linkName, country, timeZone, language, websites, inDirectory } =
      req.body as UpdateAccountRequest;
    const account = req.account!;

    if (inDirectory !== undefined && account.ownerType !== "individual") {
      return res.status(400).json({ error: "directory_of_the_organization" });
    }
    if (avatarKey !== undefined) assertUploadsPhoto(account);
    const target = { kind: "account" as const, doc: account };
    const requester = { userId: req.user!._id, clerkUserId: req.clerkUserId! };
    const announce = await applyNameChange(target, { name, linkName }, requester);
    await applyAvatarKey(account, avatarKey);
    if (description !== undefined) account.description = description;
    if (country !== undefined) account.country = country ?? undefined;
    if (timeZone !== undefined) account.timeZone = timeZone ?? undefined;
    if (language !== undefined) account.language = language ?? undefined;
    if (websites !== undefined) account.websites = websites;
    if (inDirectory !== undefined) account.hiddenFromDirectory = inDirectory ? undefined : true;
    try {
      await account.save();
    } catch (err) {
      if ((err as { code?: number }).code === 11000) return res.status(409).json({ error: "link_name_taken" });
      throw err;
    }
    if (announce) await announceNameReview(target);

    const [dto] = await toAccountDtos([account]);
    const body: UpdateAccountResponse = { account: { ...dto!, ...req.accountAccess! } };
    res.json(body);
  }),
);

/**
 * Whether a link name is free for the account, and one that is, for the form that chooses it.
 * An organization account asks about its channel, once the organization is verified.
 */
accountsRouter.get(
  "/:id/link-name",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const wanted = typeof req.query.wanted === "string" ? req.query.wanted.slice(0, 64) : undefined;
    const body: LinkNameCheckResponse = await checkLinkName(req.account!, wanted);
    res.json(body);
  }),
);

/** What the account answers on its own: greeting, away message and business hours. */
accountsRouter.get(
  "/:id/auto-replies",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const body: AutoRepliesResponse = toAutoReplies(req.account!.autoReplies);
    res.json(body);
  }),
);

accountsRouter.put(
  "/:id/auto-replies",
  loadAccount({ manage: true }),
  validateBody(updateAutoRepliesSchema),
  asyncHandler(async (req, res) => {
    const body: AutoRepliesResponse = await updateAutoReplies(req.account!, req.body as UpdateAutoRepliesRequest);
    res.json(body);
  }),
);

accountsRouter.post(
  "/:id/avatar/presign",
  loadAccount({ manage: true }),
  validateBody(presignAvatarSchema),
  asyncHandler(async (req, res) => {
    assertUploadsPhoto(req.account!);
    res.json(await presignAvatar(String(req.account!._id), req.body as PresignAvatarRequest));
  }),
);

/**
 * Asks the platform admins to verify a personal account. Organization accounts are
 * verified through their organization instead.
 */
accountsRouter.post(
  "/:id/verification",
  loadAccount({ manage: true }),
  validateBody(requestVerificationSchema),
  asyncHandler(async (req, res) => {
    const account = req.account!;
    if (account.ownerType !== "individual") {
      return res.status(400).json({ error: "verify_the_organization" });
    }
    const { note } = req.body as RequestVerificationRequest;
    await requestVerification({ kind: "account", doc: account }, req.user!._id, note);
    const [dto] = await toAccountDtos([account]);
    const body: RequestAccountVerificationResponse = { account: { ...dto!, ...req.accountAccess! } };
    res.status(201).json(body);
  }),
);

/** The plan of a personal account and what it has used. Organization accounts share their organization's. */
accountsRouter.get(
  "/:id/plan",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const account = req.account!;
    if (account.ownerType !== "individual") return res.status(400).json({ error: "plan_of_the_organization" });
    const body: PlanResponse = { plan: await planStatus({ kind: "account", doc: account }) };
    res.json(body);
  }),
);

// ---- Who can read the account's messages ------------------------------------

/**
 * Every member of the account's organization with what they may do on this account.
 * Not available for individual accounts, which only their owner can reach.
 */
accountsRouter.get(
  "/:id/access",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const account = req.account!;
    if (account.ownerType !== "organization") {
      return res.status(400).json({ error: "individual_account" });
    }
    const members = await OrganizationMember.find({ organizationId: account.organizationId }).sort({
      createdAt: 1,
    });
    const [users, grants] = await Promise.all([
      User.find({ _id: { $in: members.map((m) => m.userId) } }),
      AccountAccess.find({ accountId: account._id }),
    ]);
    const nameById = new Map(users.map((u) => [String(u._id), u.displayName]));
    const grantByUser = new Map(grants.map((g) => [String(g.userId), g.permissions]));

    const body: ListAccountAccessResponse = {
      entries: members.map((m) => {
        const implicit = m.role === "admin";
        return {
          userId: String(m.userId),
          displayName: nameById.get(String(m.userId)) ?? "(unknown)",
          orgRole: m.role,
          implicit,
          permissions: implicit
            ? [...ACCOUNT_PERMISSIONS]
            : [...(grantByUser.get(String(m.userId)) ?? [])],
        };
      }),
    };
    res.json(body);
  }),
);

/** Sets exactly which permissions an organization member has on this account (empty = no access). */
accountsRouter.put(
  "/:id/access/:userId",
  loadAccount({ manage: true }),
  validateBody(setAccountAccessSchema),
  asyncHandler(async (req, res) => {
    const account = req.account!;
    if (account.ownerType !== "organization") {
      return res.status(400).json({ error: "individual_account" });
    }
    const { permissions } = req.body as SetAccountAccessRequest;
    const { userId } = req.params;
    if (!userId || !Types.ObjectId.isValid(userId)) return res.status(404).json({ error: "not_found" });

    const member = await OrganizationMember.findOne({
      organizationId: account.organizationId,
      userId,
    });
    if (!member) return res.status(404).json({ error: "not_a_member" });
    if (member.role === "admin") {
      // Admins always hold every permission on every account of their organization.
      return res.status(400).json({ error: "user_is_admin" });
    }

    if (permissions.length === 0) {
      await AccountAccess.deleteOne({ accountId: account._id, userId });
    } else {
      await AccountAccess.findOneAndUpdate(
        { accountId: account._id, userId },
        { accountId: account._id, userId, permissions },
        { upsert: true },
      );
    }
    res.json({ ok: true, permissions });
  }),
);

// ---- API tokens --------------------------------------------------------------

accountsRouter.get(
  "/:id/tokens",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const tokens = await ApiToken.find({ accountId: req.account!._id }).sort({ createdAt: -1 });
    const body: ListApiTokensResponse = { tokens: tokens.map(toApiTokenDto) };
    res.json(body);
  }),
);

/** Creates a token. The secret is in this response only; just a hash is stored. */
accountsRouter.post(
  "/:id/tokens",
  loadAccount({ manage: true }),
  validateBody(createApiTokenSchema),
  asyncHandler(async (req, res) => {
    const { name, scopes, expiresAt } = req.body as CreateApiTokenRequest;
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      return res.status(400).json({ error: "expiry_in_past" });
    }
    const active = await ApiToken.countDocuments({
      accountId: req.account!._id,
      revokedAt: { $exists: false },
    });
    if (active >= MAX_ACTIVE_TOKENS_PER_ACCOUNT) {
      return res.status(409).json({ error: "too_many_tokens" });
    }

    const { secret, prefix, tokenHash } = generateApiTokenSecret();
    const token = await ApiToken.create({
      accountId: req.account!._id,
      name,
      prefix,
      tokenHash,
      scopes,
      createdBy: req.user!._id,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
    });
    const body: CreateApiTokenResponse = { token: toApiTokenDto(token), secret };
    res.status(201).json(body);
  }),
);

/** Renames a token or changes its permissions. */
accountsRouter.patch(
  "/:id/tokens/:tokenId",
  loadAccount({ manage: true }),
  validateBody(updateApiTokenSchema),
  asyncHandler(async (req, res) => {
    const { name, scopes } = req.body as UpdateApiTokenRequest;
    const { tokenId } = req.params;
    if (!tokenId || !Types.ObjectId.isValid(tokenId)) return res.status(404).json({ error: "not_found" });

    const token = await ApiToken.findOne({ _id: tokenId, accountId: req.account!._id });
    if (!token) return res.status(404).json({ error: "not_found" });
    if (token.revokedAt) return res.status(409).json({ error: "token_revoked" });

    if (name !== undefined) token.name = name;
    if (scopes !== undefined) token.scopes = scopes;
    await token.save();
    res.json({ token: toApiTokenDto(token) });
  }),
);

/** Revokes a token immediately. The record stays (as revoked) for the audit trail. */
accountsRouter.delete(
  "/:id/tokens/:tokenId",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const { tokenId } = req.params;
    if (!tokenId || !Types.ObjectId.isValid(tokenId)) return res.status(404).json({ error: "not_found" });

    const token = await ApiToken.findOne({ _id: tokenId, accountId: req.account!._id });
    if (!token) return res.status(404).json({ error: "not_found" });
    if (!token.revokedAt) {
      token.revokedAt = new Date();
      await token.save();
    }
    res.json({ token: toApiTokenDto(token) });
  }),
);

// ---- Webhooks ----------------------------------------------------------------

/** Plain http only while developing, to try it against a local server. */
const urlProblem = (url: string) => webhookUrlProblem(url, { allowHttp: process.env.NODE_ENV !== "production" });

async function loadWebhook(accountId: Types.ObjectId, webhookId: string | undefined) {
  if (!webhookId || !Types.ObjectId.isValid(webhookId)) return null;
  return Webhook.findOne({ _id: webhookId, accountId });
}

accountsRouter.get(
  "/:id/webhooks",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const hooks = await Webhook.find({ accountId: req.account!._id }).sort({ createdAt: 1 });
    const body: ListWebhooksResponse = { webhooks: hooks.map(toWebhookDto) };
    res.json(body);
  }),
);

/** The secret that signs the deliveries is in this response only. */
accountsRouter.post(
  "/:id/webhooks",
  loadAccount({ manage: true }),
  validateBody(createWebhookSchema),
  asyncHandler(async (req, res) => {
    const { url, events } = req.body as CreateWebhookRequest;
    const problem = urlProblem(url);
    if (problem) return res.status(400).json({ error: problem });
    if ((await Webhook.countDocuments({ accountId: req.account!._id })) >= MAX_WEBHOOKS_PER_ACCOUNT) {
      return res.status(409).json({ error: "too_many_webhooks" });
    }
    const secret = generateWebhookSecret();
    const hook = await Webhook.create({ accountId: req.account!._id, url, events, secret, createdBy: req.user!._id });
    const body: CreateWebhookResponse = { webhook: toWebhookDto(hook), secret };
    res.status(201).json(body);
  }),
);

accountsRouter.patch(
  "/:id/webhooks/:webhookId",
  loadAccount({ manage: true }),
  validateBody(updateWebhookSchema),
  asyncHandler(async (req, res) => {
    const hook = await loadWebhook(req.account!._id, req.params.webhookId);
    if (!hook) return res.status(404).json({ error: "not_found" });
    const { url, events, enabled } = req.body as UpdateWebhookRequest;
    if (url !== undefined) {
      const problem = urlProblem(url);
      if (problem) return res.status(400).json({ error: problem });
      hook.url = url;
    }
    if (events) hook.events = events;
    if (enabled === true) {
      hook.disabledAt = undefined;
      hook.disabledReason = undefined;
      hook.consecutiveFailures = 0;
      hook.failingSince = undefined;
    } else if (enabled === false && !hook.disabledAt) {
      hook.disabledAt = new Date();
      hook.disabledReason = "manual";
    }
    await hook.save();
    const body: WebhookResponse = { webhook: toWebhookDto(hook) };
    res.json(body);
  }),
);

accountsRouter.delete(
  "/:id/webhooks/:webhookId",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const hook = await loadWebhook(req.account!._id, req.params.webhookId);
    if (!hook) return res.status(404).json({ error: "not_found" });
    await Promise.all([hook.deleteOne(), WebhookDelivery.deleteMany({ webhookId: hook._id })]);
    res.status(204).end();
  }),
);

/** Sends a test event now and answers with how the server took it. */
accountsRouter.post(
  "/:id/webhooks/:webhookId/test",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const hook = await loadWebhook(req.account!._id, req.params.webhookId);
    if (!hook) return res.status(404).json({ error: "not_found" });
    const payload: WebhookPayload = {
      id: `evt_${randomUUID()}`,
      type: "webhook.test",
      createdAt: new Date().toISOString(),
      accountId: String(req.account!._id),
      data: { message: "Mensaju webhook test" },
    };
    res.json(await sendToWebhook(hook, payload));
  }),
);

/** The tries of the last week, newest first. */
accountsRouter.get(
  "/:id/webhooks/:webhookId/deliveries",
  loadAccount({ manage: true }),
  asyncHandler(async (req, res) => {
    const hook = await loadWebhook(req.account!._id, req.params.webhookId);
    if (!hook) return res.status(404).json({ error: "not_found" });
    const deliveries = await WebhookDelivery.find({ webhookId: hook._id }).sort({ createdAt: -1 }).limit(50);
    const body: ListWebhookDeliveriesResponse = { deliveries: deliveries.map(toWebhookDeliveryDto) };
    res.json(body);
  }),
);
