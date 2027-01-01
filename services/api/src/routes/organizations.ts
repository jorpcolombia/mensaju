import { Router, type Router as ExpressRouter } from "express";
import { Types } from "mongoose";
import { Account, AccountAccess, Organization, OrganizationMember, User } from "@messages/db";
import type {
  AcceptInviteRequest,
  AcceptInviteResponse,
  CreateAccountRequest,
  CreateAccountResponse,
  CreateOrganizationRequest,
  CreateOrganizationResponse,
  InviteMemberRequest,
  InviteMemberResponse,
  ListAccountsResponse,
  ListOrganizationMembersResponse,
  PlanResponse,
  PresignAvatarRequest,
  RequestOrganizationVerificationResponse,
  RequestVerificationRequest,
  UpdateOrganizationMemberRequest,
  UpdateOrganizationProfileRequest,
  UpdateOrganizationProfileResponse,
} from "@messages/shared-types";
import { requireOrgSession } from "../middleware/auth.js";
import { loadUser } from "../middleware/userContext.js";
import { loadOrganization } from "../middleware/organizationContext.js";
import { newOrganizationAccountLinkName, relinkOrganizationAccounts } from "../lib/accountLinks.js";
import { announceNameReview, applyNameChange, provisionalName, reviewForNewName } from "../lib/nameReview.js";
import { consumeOrgInvite, createOrgInvite, peekOrgInvite } from "../lib/inviteStore.js";
import { sendOrgInviteEmail } from "../lib/email.js";
import { getVerifiedEmails } from "../lib/clerkUsers.js";
import { listUserAccounts } from "../lib/accessControl.js";
import { toAccountDtos, toMyAccountDtos } from "../lib/accountPresenter.js";
import { applyAvatarKey, presignAvatar } from "../lib/avatars.js";
import { presentOrganization } from "../lib/organizationPresenter.js";
import { assertCanAddAccount, planStatus } from "../lib/plans.js";
import { reopenVerificationOnRename, requestVerification } from "../lib/verification.js";
import { stickerPacksRouter } from "./stickerPacks.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  acceptInviteSchema,
  createAccountSchema,
  createOrganizationSchema,
  inviteMemberSchema,
  presignAvatarSchema,
  requestVerificationSchema,
  updateOrganizationMemberSchema,
  updateOrganizationProfileSchema,
} from "../lib/schemas.js";

export const organizationsRouter: ExpressRouter = Router();

// Organizations are our own grouping — Clerk Organizations are deliberately not used. Clerk
// only logs people in; membership, roles and account access are all stored here.

organizationsRouter.use(requireOrgSession(), loadUser);
organizationsRouter.use("/:id/sticker-packs", loadOrganization({ admin: true }), stickerPacksRouter);

/** Creates an organization with a first account of the same name; the creator becomes its first admin. */
organizationsRouter.post(
  "/",
  validateBody(createOrganizationSchema),
  asyncHandler(async (req, res) => {
    const { name, description, websites } = req.body as CreateOrganizationRequest;
    // A brand or an insult waits for a platform admin; meanwhile both go by a provisional name.
    const nameReview = await reviewForNewName(name, { userId: req.user!._id, clerkUserId: req.clerkUserId! });
    const shownName = nameReview ? provisionalName("organization", req.user!.language) : name;

    const organization = await Organization.create({
      name: shownName,
      description,
      websites,
      approvalStatus: "pending",
      nameReview,
    });
    await OrganizationMember.create({
      organizationId: organization._id,
      userId: req.user!._id,
      role: "admin",
    });
    await Account.create({
      ownerType: "organization",
      organizationId: organization._id,
      name: shownName,
      linkName: await newOrganizationAccountLinkName(organization, shownName),
      nameReview,
    });
    if (nameReview) await announceNameReview({ kind: "organization", doc: organization });

    const body: CreateOrganizationResponse = { organization: await presentOrganization(organization) };
    res.status(201).json(body);
  }),
);

/** Accepts an invite sent by an organization admin. Must precede the "/:id" routes. */
organizationsRouter.post(
  "/invites/accept",
  validateBody(acceptInviteSchema),
  asyncHandler(async (req, res) => {
    const { inviteId } = req.body as AcceptInviteRequest;
    const pending = await peekOrgInvite(inviteId);
    if (!pending) {
      return res.status(410).json({ error: "invite_expired_or_invalid" });
    }
    // The invite is addressed to one email; a leaked link must not work for anyone else.
    const emails = await getVerifiedEmails(req.clerkUserId!);
    if (!emails.includes(pending.email.trim().toLowerCase())) {
      return res.status(403).json({ error: "invite_email_mismatch" });
    }
    const existing = await OrganizationMember.findOne({
      organizationId: pending.organizationId,
      userId: req.user!._id,
    });
    if (existing) {
      return res.status(409).json({ error: "already_member" });
    }
    const invite = await consumeOrgInvite(inviteId);
    if (!invite) {
      return res.status(410).json({ error: "invite_expired_or_invalid" });
    }
    const organization = await Organization.findById(invite.organizationId);
    if (!organization) {
      return res.status(410).json({ error: "invite_expired_or_invalid" });
    }

    await OrganizationMember.create({
      organizationId: organization._id,
      userId: req.user!._id,
      role: invite.role,
    });

    const body: AcceptInviteResponse = {
      organization: await presentOrganization(organization),
      role: invite.role,
    };
    res.json(body);
  }),
);

organizationsRouter.get(
  "/:id",
  loadOrganization(),
  asyncHandler(async (req, res) => {
    res.json({ organization: await presentOrganization(req.organization!), role: req.orgRole });
  }),
);

/** Updates the organization profile (admins only). */
organizationsRouter.patch(
  "/:id",
  loadOrganization({ admin: true }),
  validateBody(updateOrganizationProfileSchema),
  asyncHandler(async (req, res) => {
    const { name, description, websites, avatarKey, language, inDirectory } =
      req.body as UpdateOrganizationProfileRequest;
    const organization = req.organization!;

    const previousName = organization.name;
    const target = { kind: "organization" as const, doc: organization };
    const announce = await applyNameChange(target, { name }, { userId: req.user!._id, clerkUserId: req.clerkUserId! });
    const renamed = organization.name !== previousName;
    await applyAvatarKey(organization, avatarKey);
    if (description !== undefined) organization.description = description;
    if (language !== undefined) organization.language = language ?? undefined;
    if (inDirectory !== undefined) organization.hiddenFromDirectory = inDirectory ? undefined : true;
    if (websites !== undefined) {
      organization.websites = websites;
      organization.websiteUrl = undefined;
    }
    await organization.save();
    if (announce) await announceNameReview(target);
    // A verified organization that renames itself is reviewed again; its accounts' links follow
    // its name once it is verified (the old ones keep working).
    if (renamed) {
      await reopenVerificationOnRename(organization, previousName, req.user!._id);
      await relinkOrganizationAccounts(organization);
    }

    const body: UpdateOrganizationProfileResponse = {
      organization: await presentOrganization(organization),
    };
    res.json(body);
  }),
);

/** Upload URL for the organization's photo; save the returned key with PATCH /:id. */
organizationsRouter.post(
  "/:id/avatar/presign",
  loadOrganization({ admin: true }),
  validateBody(presignAvatarSchema),
  asyncHandler(async (req, res) => {
    res.json(await presignAvatar(String(req.organization!._id), req.body as PresignAvatarRequest));
  }),
);

/**
 * Asks the platform admins to verify the organization (which covers all its accounts).
 * Until approved it is limited to 20 messages per hour.
 */
organizationsRouter.post(
  "/:id/verification",
  loadOrganization({ admin: true }),
  validateBody(requestVerificationSchema),
  asyncHandler(async (req, res) => {
    const { note } = req.body as RequestVerificationRequest;
    await requestVerification({ kind: "organization", doc: req.organization! }, req.user!._id, note);
    const body: RequestOrganizationVerificationResponse = {
      organization: await presentOrganization(req.organization!),
    };
    res.status(201).json(body);
  }),
);

/** The plan and what the organization has used of it. */
organizationsRouter.get(
  "/:id/plan",
  loadOrganization({ admin: true }),
  asyncHandler(async (req, res) => {
    const body: PlanResponse = { plan: await planStatus({ kind: "organization", doc: req.organization! }) };
    res.json(body);
  }),
);

// ---- Members ----------------------------------------------------------------

organizationsRouter.get(
  "/:id/members",
  loadOrganization({ admin: true }),
  asyncHandler(async (req, res) => {
    const members = await OrganizationMember.find({ organizationId: req.organization!._id }).sort({
      createdAt: 1,
    });
    const users = await User.find({ _id: { $in: members.map((m) => m.userId) } });
    const nameById = new Map(users.map((u) => [String(u._id), u.displayName]));

    const body: ListOrganizationMembersResponse = {
      members: members.map((m) => ({
        userId: String(m.userId),
        displayName: nameById.get(String(m.userId)) ?? "(unknown)",
        role: m.role,
        createdAt: m.createdAt.toISOString(),
      })),
    };
    res.json(body);
  }),
);

async function isLastAdmin(organizationId: Types.ObjectId, userId: Types.ObjectId): Promise<boolean> {
  const admins = await OrganizationMember.find({ organizationId, role: "admin" }).select("userId");
  return admins.length === 1 && String(admins[0]!.userId) === String(userId);
}

/** Changes a member's role. An organization must always keep at least one admin. */
organizationsRouter.patch(
  "/:id/members/:userId",
  loadOrganization({ admin: true }),
  validateBody(updateOrganizationMemberSchema),
  asyncHandler(async (req, res) => {
    const { role } = req.body as UpdateOrganizationMemberRequest;
    const { userId } = req.params;
    if (!userId || !Types.ObjectId.isValid(userId)) return res.status(404).json({ error: "not_found" });

    const member = await OrganizationMember.findOne({
      organizationId: req.organization!._id,
      userId,
    });
    if (!member) return res.status(404).json({ error: "not_found" });

    if (role === "member" && member.role === "admin" && (await isLastAdmin(member.organizationId, member.userId))) {
      return res.status(409).json({ error: "last_admin" });
    }
    member.role = role;
    await member.save();
    res.json({ ok: true });
  }),
);

/** Removes a member (an admin removing anyone, or any member leaving). Their account grants go with them. */
organizationsRouter.delete(
  "/:id/members/:userId",
  loadOrganization(),
  asyncHandler(async (req, res) => {
    const { userId } = req.params;
    if (!userId || !Types.ObjectId.isValid(userId)) return res.status(404).json({ error: "not_found" });
    const isSelf = String(req.user!._id) === userId;
    if (!isSelf && req.orgRole !== "admin") return res.status(403).json({ error: "forbidden" });

    const member = await OrganizationMember.findOne({
      organizationId: req.organization!._id,
      userId,
    });
    if (!member) return res.status(404).json({ error: "not_found" });
    if (member.role === "admin" && (await isLastAdmin(member.organizationId, member.userId))) {
      return res.status(409).json({ error: "last_admin" });
    }

    const accountIds = (await Account.find({ organizationId: req.organization!._id }).select("_id")).map(
      (a) => a._id,
    );
    await AccountAccess.deleteMany({ userId, accountId: { $in: accountIds } });
    await member.deleteOne();
    res.json({ ok: true });
  }),
);

organizationsRouter.post(
  "/:id/members/invite",
  loadOrganization({ admin: true }),
  validateBody(inviteMemberSchema),
  asyncHandler(async (req, res) => {
    const { email, role } = req.body as InviteMemberRequest;
    const organization = req.organization!;

    const inviteId = await createOrgInvite({
      organizationId: String(organization._id),
      role,
      email,
    });
    await sendOrgInviteEmail({ to: email, language: req.user!.language, organizationName: organization.name, inviteId });

    const body: InviteMemberResponse = { inviteId };
    res.status(201).json(body);
  }),
);

// ---- Accounts of the organization -------------------------------------------

/** The organization's accounts the caller can reach: all of them for admins, granted ones for members. */
organizationsRouter.get(
  "/:id/accounts",
  loadOrganization(),
  asyncHandler(async (req, res) => {
    const reachable = (await listUserAccounts(req.user!._id)).filter(
      ({ account }) => String(account.organizationId) === String(req.organization!._id),
    );
    const body: ListAccountsResponse = { accounts: await toMyAccountDtos(reachable) };
    res.json(body);
  }),
);

/** Creates an account under the organization (admins only). */
organizationsRouter.post(
  "/:id/accounts",
  loadOrganization({ admin: true }),
  validateBody(createAccountSchema),
  asyncHandler(async (req, res) => {
    const { name, description } = req.body as CreateAccountRequest;
    await assertCanAddAccount(req.organization!);
    const requester = { userId: req.user!._id, clerkUserId: req.clerkUserId! };
    const nameReview = await reviewForNewName(name, requester, req.organization!._id);
    const shownName = nameReview ? provisionalName("account", req.user!.language) : name;
    const account = await Account.create({
      ownerType: "organization",
      organizationId: req.organization!._id,
      name: shownName,
      description,
      linkName: await newOrganizationAccountLinkName(req.organization!, shownName),
      nameReview,
    });
    if (nameReview) await announceNameReview({ kind: "account", doc: account });
    const [dto] = await toAccountDtos([account]);
    const body: CreateAccountResponse = {
      account: { ...dto!, permissions: ["messages:read", "messages:send"], canManage: true },
    };
    res.status(201).json(body);
  }),
);
