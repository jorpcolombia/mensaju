import { Router, type Router as ExpressRouter } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { Account, AccountReport, ApprovalAuditLog, Organization, Sticker, User } from "@messages/db";
import type {
  AccountReportResponse,
  AdminSearchResponse,
  ApprovalDecision,
  ListAccountReportsResponse,
  ReviewReportRequest,
  ListAdminAccountsResponse,
  ListPendingOrganizationsResponse,
  ListStickerPacksResponse,
  OrganizationApprovalActionRequest,
  PlanResponse,
  SetPlanRequest,
} from "@messages/shared-types";
import { requireAdminSession } from "../middleware/auth.js";
import { loadAdmin } from "../middleware/userContext.js";
import { toAccountDtos } from "../lib/accountPresenter.js";
import { toAuditLogDto } from "../lib/dto.js";
import { presentOrganization } from "../lib/organizationPresenter.js";
import { planStatus, setPlan, type PlanOwner } from "../lib/plans.js";
import { applyDecision, type VerificationTarget } from "../lib/verification.js";
import { organizationPacks } from "../lib/stickers.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import { organizationApprovalActionSchema, reviewReportSchema, setPlanSchema } from "../lib/schemas.js";
import { presentReports } from "../lib/reports.js";

export const adminRouter: ExpressRouter = Router();

adminRouter.use(requireAdminSession(), loadAdmin);

const listQuerySchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "suspended"]).optional(),
  /** Only the ones waiting for a decision after an explicit verification request. */
  requested: z.enum(["true"]).optional(),
});

/** Requests first (oldest request first, so nobody waits forever), then the rest by recency. */
function listFilter(query: unknown) {
  const { status, requested } = listQuerySchema.parse(query);
  const filter: Record<string, unknown> = {};
  if (status) filter.approvalStatus = status;
  if (requested) {
    filter.approvalStatus = "pending";
    filter.verificationRequestedAt = { $exists: true };
  }
  return filter;
}

function sortRequestsFirst<T extends { verificationRequestedAt?: Date; createdAt: Date }>(docs: T[]): T[] {
  return [...docs].sort((a, b) => {
    const ar = a.verificationRequestedAt?.getTime();
    const br = b.verificationRequestedAt?.getTime();
    if (ar && br) return ar - br;
    if (ar) return -1;
    if (br) return 1;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
}

async function withOwnerNames<T extends { ownerUserId?: string }>(accounts: T[]): Promise<(T & { ownerName?: string })[]> {
  const ids = accounts.flatMap((a) => (a.ownerUserId ? [a.ownerUserId] : []));
  const users = ids.length ? await User.find({ _id: { $in: ids } }) : [];
  const nameById = new Map(users.map((u) => [String(u._id), u.displayName]));
  return accounts.map((a) => ({ ...a, ownerName: a.ownerUserId ? nameById.get(a.ownerUserId) : undefined }));
}

// ---- Organizations ----------------------------------------------------------------

async function findOrganization(id: string | undefined) {
  return id && Types.ObjectId.isValid(id) ? Organization.findById(id) : null;
}

adminRouter.get(
  "/organizations",
  asyncHandler(async (req, res) => {
    const organizations = sortRequestsFirst(await Organization.find(listFilter(req.query)));
    const body: ListPendingOrganizationsResponse = {
      organizations: await Promise.all(organizations.map(presentOrganization)),
    };
    res.json(body);
  }),
);

adminRouter.get(
  "/organizations/:id",
  asyncHandler(async (req, res) => {
    const organization = await findOrganization(req.params.id);
    if (!organization) return res.status(404).json({ error: "not_found" });
    res.json({ organization: await presentOrganization(organization) });
  }),
);

/** The accounts of an organization, so a reviewer sees what the verification covers. */
adminRouter.get(
  "/organizations/:id/accounts",
  asyncHandler(async (req, res) => {
    const organization = await findOrganization(req.params.id);
    if (!organization) return res.status(404).json({ error: "not_found" });
    const accounts = await Account.find({ organizationId: organization._id }).sort({ name: 1 });
    const body: ListAdminAccountsResponse = { accounts: await toAccountDtos(accounts) };
    res.json(body);
  }),
);

adminRouter.get(
  "/organizations/:id/sticker-packs",
  asyncHandler(async (req, res) => {
    const organization = await findOrganization(req.params.id);
    if (!organization) return res.status(404).json({ error: "not_found" });
    const body: ListStickerPacksResponse = { packs: await organizationPacks(organization._id) };
    res.json(body);
  }),
);

/** Takes an inappropriate sticker down: nobody can send it and its image stops showing in old messages. */
adminRouter.delete(
  "/stickers/:id",
  asyncHandler(async (req, res) => {
    const id = req.params.id!;
    const sticker = Types.ObjectId.isValid(id) ? await Sticker.findById(id) : null;
    if (!sticker) return res.status(404).json({ error: "not_found" });
    const now = new Date();
    sticker.removedAt ??= now;
    sticker.blockedAt ??= now;
    sticker.blockedBy ??= req.admin!._id;
    await sticker.save();
    res.status(204).end();
  }),
);

adminRouter.get(
  "/organizations/:id/audit-log",
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id!)) return res.status(404).json({ error: "not_found" });
    const entries = await ApprovalAuditLog.find({ organizationId: req.params.id }).sort({
      createdAt: -1,
    });
    res.json({ entries: entries.map(toAuditLogDto) });
  }),
);

// ---- Individual accounts ----------------------------------------------------------

/** Organization accounts are verified through their organization, so only individual ones are reviewed here. */
async function findIndividualAccount(id: string | undefined) {
  return id && Types.ObjectId.isValid(id)
    ? Account.findOne({ _id: id, ownerType: "individual" })
    : null;
}

adminRouter.get(
  "/accounts",
  asyncHandler(async (req, res) => {
    const accounts = sortRequestsFirst(
      await Account.find({ ...listFilter(req.query), ownerType: "individual" }),
    );
    const body: ListAdminAccountsResponse = {
      accounts: await withOwnerNames(await toAccountDtos(accounts)),
    };
    res.json(body);
  }),
);

adminRouter.get(
  "/accounts/:id",
  asyncHandler(async (req, res) => {
    const account = await findIndividualAccount(req.params.id);
    if (!account) return res.status(404).json({ error: "not_found" });
    const [dto] = await withOwnerNames(await toAccountDtos([account]));
    res.json({ account: dto });
  }),
);

adminRouter.get(
  "/accounts/:id/audit-log",
  asyncHandler(async (req, res) => {
    const account = await findIndividualAccount(req.params.id);
    if (!account) return res.status(404).json({ error: "not_found" });
    const entries = await ApprovalAuditLog.find({ accountId: account._id }).sort({ createdAt: -1 });
    res.json({ entries: entries.map(toAuditLogDto) });
  }),
);

// ---- Plans (same for both) --------------------------------------------------------

async function findPlanOwner(kind: string, id: string | undefined): Promise<PlanOwner | null> {
  if (kind === "organizations") {
    const doc = await findOrganization(id);
    return doc && { kind: "organization", doc };
  }
  const doc = await findIndividualAccount(id);
  return doc && { kind: "account", doc };
}

for (const kind of ["organizations", "accounts"]) {
  adminRouter.get(
    `/${kind}/:id/plan`,
    asyncHandler(async (req, res) => {
      const owner = await findPlanOwner(kind, req.params.id);
      if (!owner) return res.status(404).json({ error: "not_found" });
      const body: PlanResponse = { plan: await planStatus(owner) };
      res.json(body);
    }),
  );
  adminRouter.put(
    `/${kind}/:id/plan`,
    validateBody(setPlanSchema),
    asyncHandler(async (req, res) => {
      const { plan, limits } = req.body as SetPlanRequest;
      const owner = await findPlanOwner(kind, req.params.id);
      if (!owner) return res.status(404).json({ error: "not_found" });
      await setPlan(owner, plan, limits, req.admin!._id);
      const body: PlanResponse = { plan: await planStatus(owner) };
      res.json(body);
    }),
  );
}

// ---- Decisions (same four for both) -----------------------------------------------

function decisionRoute(kind: VerificationTarget["kind"], action: ApprovalDecision) {
  return asyncHandler(async (req, res) => {
    const { note } = req.body as OrganizationApprovalActionRequest;
    if (kind === "organization") {
      const organization = await findOrganization(req.params.id);
      if (!organization) return res.status(404).json({ error: "not_found" });
      await applyDecision({ kind, doc: organization }, action, req.admin!._id, note);
      return res.json({ organization: await presentOrganization(organization) });
    }
    const account = await findIndividualAccount(req.params.id);
    if (!account) return res.status(404).json({ error: "not_found" });
    await applyDecision({ kind, doc: account }, action, req.admin!._id, note);
    const [dto] = await withOwnerNames(await toAccountDtos([account]));
    res.json({ account: dto });
  });
}

const DECISIONS: ApprovalDecision[] = ["approve", "reject", "suspend", "reinstate"];
for (const action of DECISIONS) {
  adminRouter.post(
    `/organizations/:id/${action}`,
    validateBody(organizationApprovalActionSchema),
    decisionRoute("organization", action),
  );
  adminRouter.post(
    `/accounts/:id/${action}`,
    validateBody(organizationApprovalActionSchema),
    decisionRoute("account", action),
  );
}

// ---- Search --------------------------------------------------------------------

/** Per kind: enough to find one, not a listing. */
const SEARCH_LIMIT = 20;

const searchQuerySchema = z.object({ q: z.string().trim().min(2).max(100) });

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * One box for everything an admin may look for: organizations, accounts (personal and of
 * organizations) and reports, by name, link name, website, owner's name, report note or id.
 */
adminRouter.get(
  "/search",
  asyncHandler(async (req, res) => {
    const parsed = searchQuerySchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: "invalid_query" });
    const { q } = parsed.data;
    const pattern = new RegExp(escapeRegex(q), "i");
    const byId = Types.ObjectId.isValid(q) && /^[0-9a-f]{24}$/i.test(q) ? [{ _id: new Types.ObjectId(q) }] : [];

    const owners = await User.find({ displayName: pattern }).select("_id").limit(SEARCH_LIMIT);
    const [organizations, accounts] = await Promise.all([
      Organization.find({
        $or: [...byId, { name: pattern }, { linkName: pattern }, { websites: pattern }, { websiteUrl: pattern }],
      })
        .sort({ name: 1 })
        .limit(SEARCH_LIMIT),
      Account.find({
        $or: [
          ...byId,
          { name: pattern },
          { linkName: pattern },
          { formerLinkNames: pattern },
          { websites: pattern },
          ...(owners.length ? [{ ownerUserId: { $in: owners.map((u) => u._id) } }] : []),
        ],
      })
        .sort({ name: 1 })
        .limit(SEARCH_LIMIT),
    ]);

    // Reports of what was found, plus those whose note or id matches; open ones first.
    const reports = await AccountReport.find({
      $or: [
        ...byId,
        { note: pattern },
        ...(accounts.length ? [{ accountId: { $in: accounts.map((a) => a._id) } }] : []),
      ],
    })
      .sort({ status: -1, createdAt: -1 })
      .limit(SEARCH_LIMIT);

    const body: AdminSearchResponse = {
      organizations: await Promise.all(organizations.map(presentOrganization)),
      accounts: await withOwnerNames(await toAccountDtos(accounts)),
      reports: await presentReports(reports),
    };
    res.json(body);
  }),
);

// ---- Reports -----------------------------------------------------------------

const reportsQuerySchema = z.object({
  status: z.enum(["open", "dismissed", "actioned"]).default("open"),
  accountId: z.string().refine((id) => Types.ObjectId.isValid(id)).optional(),
});

/** Reports customers made about accounts: the open ones oldest first, the reviewed ones newest first. */
adminRouter.get(
  "/reports",
  asyncHandler(async (req, res) => {
    const { status, accountId } = reportsQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = { status };
    if (accountId) filter.accountId = accountId;
    const reports = await AccountReport.find(filter)
      .sort({ createdAt: status === "open" ? 1 : -1 })
      .limit(200);
    const body: ListAccountReportsResponse = { reports: await presentReports(reports) };
    res.json(body);
  }),
);

/** Closes a report: nothing to do, or acted on (suspending the account is done on its own page). */
adminRouter.put(
  "/reports/:id",
  validateBody(reviewReportSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const report = id && Types.ObjectId.isValid(id) ? await AccountReport.findById(id) : null;
    if (!report) return res.status(404).json({ error: "not_found" });
    const { status } = req.body as ReviewReportRequest;
    report.status = status;
    report.reviewedBy = req.admin!._id;
    report.reviewedAt = new Date();
    await report.save();
    const [dto] = await presentReports([report]);
    const body: AccountReportResponse = { report: dto! };
    res.json(body);
  }),
);
