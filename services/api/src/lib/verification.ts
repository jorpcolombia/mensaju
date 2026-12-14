import type { HydratedDocument, Types } from "mongoose";
import { Account, ApprovalAuditLog, OrganizationMember, User } from "@messages/db";
import type { AccountDoc, OrganizationDoc } from "@messages/db";
import type { ApprovalDecision } from "@messages/shared-types";
import { env } from "../env.js";
import { listAdminUserIds } from "../config/admins.js";
import { getVerifiedEmails } from "./clerkUsers.js";
import { HttpError } from "./httpError.js";
import { enqueue } from "./jobs.js";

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

async function firstVerifiedEmail(clerkUserId: string): Promise<string | undefined> {
  try {
    return (await getVerifiedEmails(clerkUserId))[0];
  } catch (err) {
    // Someone who is no longer in Clerk must not keep the others from being told.
    if ((err as { status?: number }).status === 404) return undefined;
    throw err;
  }
}

/** Platform admins to tell about verification requests and companies asking for a plan: ADMIN_NOTIFY_EMAILS plus each admin's Clerk email. */
export async function adminRecipients(): Promise<string[]> {
  const emails = new Set<string>(env.adminNotifyEmails);
  for (const clerkUserId of listAdminUserIds()) {
    const email = await firstVerifiedEmail(clerkUserId);
    if (email) emails.add(email);
  }
  return [...emails];
}

/** Everyone who is responsible for the target: the organization's admins, or the account's owner. */
async function ownerRecipients({ kind, id }: DecisionNotice): Promise<string[]> {
  let userIds: Types.ObjectId[];
  if (kind === "organization") {
    const admins = await OrganizationMember.find({ organizationId: id, role: "admin" });
    userIds = admins.map((m) => m.userId);
  } else {
    const account = await Account.findById(id);
    userIds = account?.ownerUserId ? [account.ownerUserId] : [];
  }
  const users = await User.find({ _id: { $in: userIds } });
  const emails = await Promise.all(users.map((u) => firstVerifiedEmail(u.clerkUserId)));
  return [...new Set(emails.filter((e): e is string => Boolean(e)))];
}

export async function notifyAdminsOfRequest(notice: RequestNotice): Promise<void> {
  const recipients = await adminRecipients();
  if (recipients.length === 0) {
    console.warn("[verification] request received but there is nobody to notify (set ADMIN_NOTIFY_EMAILS)");
  }
  await enqueue(...recipients.map((to) => ({ name: "verificationRequestEmail" as const, data: { to, ...notice } })));
}

export async function notifyOwnersOfDecision(notice: DecisionNotice): Promise<void> {
  const recipients = await ownerRecipients(notice);
  const { name, action, note, link } = notice;
  await enqueue(
    ...recipients.map((to) => ({
      name: "verificationDecisionEmail" as const,
      data: { to, name, action, note, link },
    })),
  );
}
