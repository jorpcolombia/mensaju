import { Router, type Router as ExpressRouter } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { Account, AccountReport, ApprovalAuditLog, Organization, Sticker, User } from "@messages/db";
import type {
  AdminNameReview,
  ListNameReviewsResponse,
  NameReviewDecisionRequest,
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
import { toAuditLogDto, toNameReviewDto } from "../lib/dto.js";
import { decideName, type NameDecision, type NameTarget } from "../lib/nameReview.js";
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
  /** The `nextCursor` of the page before. */
  cursor: z.string().regex(/^[rc]_\d+_[0-9a-f]{24}$/i).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

function listFilter({ status, requested }: z.output<typeof listQuerySchema>) {
  const filter: Record<string, unknown> = {};
  if (status) filter.approvalStatus = status;
  if (requested) {
    filter.approvalStatus = "pending";
    filter.verificationRequestedAt = { $exists: true };
  }
  return filter;
}

interface Queued {
  _id: Types.ObjectId;
  verificationRequestedAt?: Date;
  createdAt: Date;
}

/**
 * One page of organizations or individual accounts: requests first (oldest request first, so
 * nobody waits forever), then the rest by recency. The cursor says which of the two parts it is
 * in (`r` or `c`), and the date and id of the last one shown.
 */
async function pageRequestsFirst<T extends Queued>(
  find: (filter: object, sort: Record<string, 1 | -1>, limit: number) => PromiseLike<T[]>,
  query: unknown,
  base: Record<string, unknown> = {},
): Promise<{ docs: T[]; nextCursor?: string }> {
  const parsed = listQuerySchema.parse(query);
  const filter = { ...listFilter(parsed), ...base };
  const { limit } = parsed;
  const [part, ms, id] = parsed.cursor?.split("_") ?? [];
  const after = ms && id ? { at: new Date(Number(ms)), id: new Types.ObjectId(id) } : undefined;

  const docs: T[] = [];
  if (part !== "c") {
    const page = await find(
      {
        $and: [
          filter,
          { verificationRequestedAt: { $type: "date" } },
          after
            ? {
                $or: [
                  { verificationRequestedAt: { $gt: after.at } },
                  { verificationRequestedAt: after.at, _id: { $gt: after.id } },
                ],
              }
            : {},
        ],
      },
      { verificationRequestedAt: 1, _id: 1 },
      limit + 1,
    );
    docs.push(...page);
  }
  if (docs.length <= limit) {
    const own = part === "c" ? after : undefined;
    const page = await find(
      {
        $and: [
          filter,
          { verificationRequestedAt: { $not: { $type: "date" } } },
          own ? { $or: [{ createdAt: { $lt: own.at } }, { createdAt: own.at, _id: { $lt: own.id } }] } : {},
        ],
      },
      { createdAt: -1, _id: -1 },
      limit + 1 - docs.length,
    );
    docs.push(...page);
  }
  const shown = docs.slice(0, limit);
  const last = shown.at(-1);
  if (docs.length <= limit || !last) return { docs: shown };
  const nextCursor = last.verificationRequestedAt
    ? `r_${last.verificationRequestedAt.getTime()}_${last._id}`
    : `c_${last.createdAt.getTime()}_${last._id}`;
  return { docs: shown, nextCursor };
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
    const { docs, nextCursor } = await pageRequestsFirst(
      (filter, sort, limit) => Organization.find(filter).sort(sort).limit(limit),
      req.query,
    );
    const body: ListPendingOrganizationsResponse = {
      organizations: await Promise.all(docs.map(presentOrganization)),
      nextCursor,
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
    const { docs, nextCursor } = await pageRequestsFirst(
      (filter, sort, limit) => Account.find(filter).sort(sort).limit(limit),
      req.query,
      { ownerType: "individual" },
    );
    const body: ListAdminAccountsResponse = {
      accounts: await withOwnerNames(await toAccountDtos(docs)),
      nextCursor,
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

// ---- Names that matched a brand or an insult -------------------------------------

const nameReviewsQuerySchema = z.object({ status: z.enum(["pending", "rejected"]).default("pending") });

/** Waiting ones oldest first, so nobody waits forever; rejected ones newest first. */
adminRouter.get(
  "/name-reviews",
  asyncHandler(async (req, res) => {
    const { status } = nameReviewsQuerySchema.parse(req.query);
    const filter = { "nameReview.status": status };
    const sort = { "nameReview.requestedAt": status === "pending" ? 1 : -1 } as const;
    const [organizations, accounts] = await Promise.all([
      Organization.find(filter).sort(sort).limit(200),
      Account.find(filter).sort(sort).limit(200),
    ]);
    const organizationIds = accounts.flatMap((a) => (a.organizationId ? [a.organizationId] : []));
    const userIds = [...organizations, ...accounts].flatMap((d) => (d.nameReview?.requestedBy ? [d.nameReview.requestedBy] : []));
    const [owners, users] = await Promise.all([
      organizationIds.length ? Organization.find({ _id: { $in: organizationIds } }).select("name") : [],
      userIds.length ? User.find({ _id: { $in: userIds } }).select("displayName") : [],
    ]);
    const orgName = new Map(owners.map((o) => [String(o._id), o.name]));
    const userName = new Map(users.map((u) => [String(u._id), u.displayName]));
    const requester = (id?: Types.ObjectId) => (id ? userName.get(String(id)) : undefined);

    const reviews: AdminNameReview[] = [
      ...organizations.map((o) => ({
        kind: "organization" as const,
        id: String(o._id),
        currentName: o.name,
        requestedByName: requester(o.nameReview!.requestedBy),
        review: toNameReviewDto(o.nameReview)!,
      })),
      ...accounts.map((a) => ({
        kind: "account" as const,
        id: String(a._id),
        currentName: a.name,
        linkName: a.linkName,
        organizationId: a.organizationId ? String(a.organizationId) : undefined,
        organizationName: a.organizationId ? orgName.get(String(a.organizationId)) : undefined,
        requestedByName: requester(a.nameReview!.requestedBy),
        review: toNameReviewDto(a.nameReview)!,
      })),
    ].sort((x, y) => (status === "pending" ? 1 : -1) * x.review.requestedAt.localeCompare(y.review.requestedAt));
    const body: ListNameReviewsResponse = { reviews };
    res.json(body);
  }),
);

async function findNameTarget(kind: string | undefined, id: string | undefined): Promise<NameTarget | null> {
  if (!id || !Types.ObjectId.isValid(id)) return null;
  if (kind === "organizations") {
    const doc = await Organization.findById(id);
    return doc && { kind: "organization", doc };
  }
  if (kind === "accounts") {
    const doc = await Account.findById(id);
    return doc && { kind: "account", doc };
  }
  return null;
}

for (const action of ["approve", "reject"] as NameDecision[]) {
  adminRouter.post(
    `/name-reviews/:kind/:id/${action}`,
    validateBody(organizationApprovalActionSchema),
    asyncHandler(async (req, res) => {
      const target = await findNameTarget(req.params.kind, req.params.id);
      if (!target) return res.status(404).json({ error: "not_found" });
      const { note } = req.body as NameReviewDecisionRequest;
      await decideName(target, action, req.admin!._id, note);
      res.json({ ok: true });
    }),
  );
}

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
