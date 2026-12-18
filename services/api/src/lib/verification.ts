import type { HydratedDocument, Types } from "mongoose";
import { Account, ApprovalAuditLog, OrganizationMember, User } from "@messages/db";
import type { AccountDoc, OrganizationDoc } from "@messages/db";
import type { ApprovalDecision } from "@messages/shared-types";
import { env } from "../env.js";
import { listAdminUserIds } from "../config/admins.js";
import { getVerifiedEmails } from "./clerkUsers.js";
import type { Recipient } from "./email.js";
import { relinkOrganizationAccounts } from "./accountLinks.js";
import { HttpError } from "./httpError.js";
import { enqueue, enqueueOrThrow } from "./jobs.js";
import { logger } from "./logger.js";

/**
 * What can be verified: an organization (which covers all its accounts) or an individual
 * account. Both carry the same approval fields, so the workflow below treats them alike.
 */
export type VerificationTarget =
  | { kind: "organization"; doc: HydratedDocument<OrganizationDoc> }
  | { kind: "account"; doc: HydratedDocument<AccountDoc> };

const DECISION_STATUS = {
  approve: "approved",
  reject: "rejected",
  suspend: "suspended",
  reinstate: "pending",
} as const;

function auditTarget(target: VerificationTarget) {
  return target.kind === "organization"
    ? { organizationId: target.doc._id }
    : { accountId: target.doc._id };
}

function panelLink(target: VerificationTarget): string {
  return `${env.webBaseUrl}/panel/${target.kind === "organization" ? "organizations" : "accounts"}/${target.doc._id}/verification`;
}

function adminLink(target: VerificationTarget): string {
  return `${env.webBaseUrl}/admin/${target.kind === "organization" ? "organizations" : "accounts"}/${target.doc._id}`;
}

/**
 * The owner (organization admin / account owner) asks the platform admins to verify them.
 * Allowed while unverified (`pending` without an open request, or `rejected`); a suspended
 * target has to wait for a reinstatement.
 */
export async function requestVerification(
  target: VerificationTarget,
  requestedBy: Types.ObjectId,
  note?: string,
): Promise<void> {
  const doc = target.doc;
  if (doc.approvalStatus === "approved") throw new HttpError(409, "already_approved");
  if (doc.approvalStatus === "suspended") throw new HttpError(409, "suspended");
  if (doc.approvalStatus === "pending" && doc.verificationRequestedAt) {
    throw new HttpError(409, "already_requested");
  }

  const previousStatus = doc.approvalStatus;
  doc.approvalStatus = "pending";
  doc.verificationRequestedAt = new Date();
  doc.verificationNote = note || undefined;
  await doc.save();

  await ApprovalAuditLog.create({
    ...auditTarget(target),
    requestedBy,
    action: "request",
    previousStatus,
    newStatus: "pending",
    note,
  });

  await enqueue({
    name: "verificationRequest",
    data: { kind: target.kind, name: doc.name, link: adminLink(target), note },
  });
}

/**
 * A verified organization that changes its name goes back to `pending`, with a request open for
 * the platform admins: what they verified was the old name. Its accounts' links keep the old name
 * until they approve it again (`relinkOrganizationAccounts` only runs for verified ones).
 */
export async function reopenVerificationOnRename(
  organization: HydratedDocument<OrganizationDoc>,
  previousName: string,
  requestedBy: Types.ObjectId,
): Promise<void> {
  if (organization.approvalStatus !== "approved" || organization.name === previousName) return;
  // Written in no language: it reaches each platform admin in theirs.
  const note = `«${previousName}» → «${organization.name}»`;
  organization.approvalStatus = "pending";
  organization.verificationRequestedAt = new Date();
  organization.verificationNote = note;
  organization.decisionNote = undefined;
  await organization.save();

  const target: VerificationTarget = { kind: "organization", doc: organization };
  await ApprovalAuditLog.create({
    ...auditTarget(target),
    requestedBy,
    action: "request",
    previousStatus: "approved",
    newStatus: "pending",
    note,
  });

  await enqueue({
    name: "verificationRequest",
    data: { kind: "organization", name: organization.name, link: adminLink(target), note },
  });
}

/** A platform admin decides. Any decision closes the open request. */
export async function applyDecision(
  target: VerificationTarget,
  action: ApprovalDecision,
  adminId: Types.ObjectId,
  note?: string,
): Promise<void> {
  const doc = target.doc;
  const previousStatus = doc.approvalStatus;
  const newStatus = DECISION_STATUS[action];

  doc.approvalStatus = newStatus;
  doc.decisionNote = note || undefined;
  doc.decidedAt = new Date();
  doc.verificationRequestedAt = undefined;
  doc.verificationNote = undefined;
  if (action === "approve" && target.kind === "organization") {
    target.doc.approvedAt = new Date();
    target.doc.approvedBy = adminId;
  }
  await doc.save();
  // Once verified, its accounts' links carry its name instead of a random one.
  if (action === "approve" && target.kind === "organization") await relinkOrganizationAccounts(target.doc);

  await ApprovalAuditLog.create({
    ...auditTarget(target),
    adminId,
    action,
    previousStatus,
    newStatus,
    note,
  });

  await enqueue({
    name: "verificationDecision",
    data: { kind: target.kind, id: String(doc._id), name: doc.name, link: panelLink(target), action, note },
  });
}

// ---- Notifications, sent in the background: the decision itself is already stored ---------

interface NoticeTarget {
  kind: VerificationTarget["kind"];
  name: string;
  link: string;
  note?: string;
}
export type RequestNotice = NoticeTarget;
export interface DecisionNotice extends NoticeTarget {
  id: string;
  action: ApprovalDecision;
}

export async function firstVerifiedEmail(clerkUserId: string): Promise<string | undefined> {
  try {
    return (await getVerifiedEmails(clerkUserId))[0];
  } catch (err) {
    // Someone who is no longer in Clerk must not keep the others from being told.
    if ((err as { status?: number }).status === 404) return undefined;
    throw err;
  }
}

/** Platform admins to tell about verification requests and companies asking for a plan: ADMIN_NOTIFY_EMAILS plus each admin's Clerk email. */
export async function adminRecipients(): Promise<Recipient[]> {
  const recipients = new Map<string, Recipient>(env.adminNotifyEmails.map((to) => [to, { to }]));
  for (const clerkUserId of listAdminUserIds()) {
    const to = await firstVerifiedEmail(clerkUserId);
    if (!to) continue;
    const user = await User.findOne({ clerkUserId }).select("language");
    recipients.set(to, { to, language: user?.language });
  }
  return [...recipients.values()];
}

/** Everyone who is responsible for the target: the organization's admins, or the account's owner. */
async function ownerRecipients({ kind, id }: DecisionNotice): Promise<Recipient[]> {
  let userIds: Types.ObjectId[];
  if (kind === "organization") {
    const admins = await OrganizationMember.find({ organizationId: id, role: "admin" });
    userIds = admins.map((m) => m.userId);
  } else {
    const account = await Account.findById(id);
    userIds = account?.ownerUserId ? [account.ownerUserId] : [];
  }
  const users = await User.find({ _id: { $in: userIds } });
  const recipients = await Promise.all(
    users.map(async ({ clerkUserId, language }) => ({ to: await firstVerifiedEmail(clerkUserId), language })),
  );
  // Clerk gives each email to one user only, so nobody is here twice.
  return recipients.flatMap(({ to, language }) => (to ? [{ to, language }] : []));
}

export async function notifyAdminsOfRequest(notice: RequestNotice): Promise<void> {
  const recipients = await adminRecipients();
  if (recipients.length === 0) {
    logger.warn("verification request received but there is nobody to notify (set ADMIN_NOTIFY_EMAILS)");
  }
  // Inside the verificationRequest job, as below: if this can't be queued, that job is tried again.
  await enqueueOrThrow(
    ...recipients.map((recipient) => ({ name: "verificationRequestEmail" as const, data: { ...recipient, ...notice } })),
  );
}

export async function notifyOwnersOfDecision(notice: DecisionNotice): Promise<void> {
  const recipients = await ownerRecipients(notice);
  const { name, action, note, link } = notice;
  await enqueueOrThrow(
    ...recipients.map((recipient) => ({
      name: "verificationDecisionEmail" as const,
      data: { ...recipient, name, action, note, link },
    })),
  );
}
