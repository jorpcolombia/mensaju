import type { HydratedDocument, Types } from "mongoose";
import { ApprovalAuditLog, OrganizationMember, User } from "@messages/db";
import type { AccountDoc, OrganizationDoc } from "@messages/db";
import type { ApprovalDecision } from "@messages/shared-types";
import { env } from "../env.js";
import { listAdminUserIds } from "../config/admins.js";
import { getVerifiedEmails } from "./clerkUsers.js";
import { sendVerificationDecisionEmail, sendVerificationRequestEmail } from "./email.js";
import { HttpError } from "./httpError.js";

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

  void notifyAdminsOfRequest(target, note);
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

  void notifyOwnersOfDecision(target, action, note);
}

// ---- Notifications (best effort: the decision itself is already stored) ----------------

async function firstVerifiedEmail(clerkUserId: string): Promise<string | undefined> {
  try {
    return (await getVerifiedEmails(clerkUserId))[0];
  } catch {
    return undefined;
  }
}

/** Platform admins to tell about new requests: ADMIN_NOTIFY_EMAILS plus each admin's Clerk email. */
async function adminRecipients(): Promise<string[]> {
  const emails = new Set<string>(env.adminNotifyEmails);
  for (const clerkUserId of listAdminUserIds()) {
    const email = await firstVerifiedEmail(clerkUserId);
    if (email) emails.add(email);
  }
  return [...emails];
}

/** Everyone who is responsible for the target: the organization's admins, or the account's owner. */
async function ownerRecipients(target: VerificationTarget): Promise<string[]> {
  let userIds: Types.ObjectId[];
  if (target.kind === "organization") {
    const admins = await OrganizationMember.find({
      organizationId: target.doc._id,
      role: "admin",
    });
    userIds = admins.map((m) => m.userId);
  } else {
    userIds = target.doc.ownerUserId ? [target.doc.ownerUserId] : [];
  }
  const users = await User.find({ _id: { $in: userIds } });
  const emails = await Promise.all(users.map((u) => firstVerifiedEmail(u.clerkUserId)));
  return [...new Set(emails.filter((e): e is string => Boolean(e)))];
}

async function notifyAdminsOfRequest(target: VerificationTarget, note?: string): Promise<void> {
  try {
    const recipients = await adminRecipients();
    if (recipients.length === 0) {
      console.warn("[verification] request received but there is nobody to notify (set ADMIN_NOTIFY_EMAILS)");
    }
    await Promise.all(
      recipients.map((to) =>
        sendVerificationRequestEmail({
          to,
          kind: target.kind,
          name: target.doc.name,
          note,
          link: adminLink(target),
        }).catch((err) => console.error("[verification] admin email failed", err)),
      ),
    );
  } catch (err) {
    console.error("[verification] notifying admins failed", err);
  }
}

async function notifyOwnersOfDecision(
  target: VerificationTarget,
  action: ApprovalDecision,
  note?: string,
): Promise<void> {
  try {
    const recipients = await ownerRecipients(target);
    await Promise.all(
      recipients.map((to) =>
        sendVerificationDecisionEmail({
          to,
          name: target.doc.name,
          action,
          note,
          link: panelLink(target),
        }).catch((err) => console.error("[verification] decision email failed", err)),
      ),
    );
  } catch (err) {
    console.error("[verification] notifying owners failed", err);
  }
}
