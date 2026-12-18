import type { HydratedDocument, Types } from "mongoose";
import { Account, Organization, OrganizationMember, User } from "@messages/db";
import type { AccountDoc, NameReviewDoc, OrganizationDoc } from "@messages/db";
import { DEFAULT_LANGUAGE, splitLinkName, type Language } from "@messages/shared-types";
import { env } from "../env.js";
import { applyLinkName, relinkOrganizationAccounts } from "./accountLinks.js";
import { getVerifiedEmails } from "./clerkUsers.js";
import type { Recipient } from "./email.js";
import { HttpError } from "./httpError.js";
import { enqueue, enqueueOrThrow } from "./jobs.js";
import { logger } from "./logger.js";
import { allApproved, restrictedTerms } from "./restrictedNames.js";
import { adminRecipients, firstVerifiedEmail } from "./verification.js";

/**
 * Names and public links that contain a well-known brand or an insult (`config/restrictedNames.ts`)
 * are not used until a platform admin approves them. Only someone with a verified email may ask
 * for one. Meanwhile the organization or account keeps the name it had (a new one gets a
 * provisional name), and its `nameReview` says what waits. Approved brands stay approved for it
 * (`approvedNameTerms`), and an organization's for all its accounts.
 */

export type NameTarget =
  | { kind: "organization"; doc: HydratedDocument<OrganizationDoc> }
  | { kind: "account"; doc: HydratedDocument<AccountDoc> };

/** Who asks for the name: a signed-in user, or `null` for an API token, which has no email to check. */
export type NameRequester = { userId: Types.ObjectId; clerkUserId: string } | null;

export interface NameChange {
  name?: string;
  /** `null` removes the public link's name. */
  linkName?: string | null;
}

export type NameDecision = "approve" | "reject";

const PROVISIONAL: Record<NameTarget["kind"], Record<Language, string>> = {
  organization: { es: "Organización nueva", en: "New organization", pt: "Nova organização" },
  account: { es: "Cuenta nueva", en: "New account", pt: "Nova conta" },
};

/** What a new organization or account is called while the name it asked for waits. */
export function provisionalName(kind: NameTarget["kind"], language: Language = DEFAULT_LANGUAGE): string {
  return PROVISIONAL[kind][language];
}

/** Brands and words this target may already use: its own, and its organization's for an account. */
async function approvedTermsOf(target: NameTarget | { kind: "new"; organizationId?: Types.ObjectId }) {
  const own = target.kind === "new" ? [] : (target.doc.approvedNameTerms ?? []);
  const organizationId =
    target.kind === "new" ? target.organizationId : target.kind === "account" ? target.doc.organizationId : undefined;
  if (!organizationId) return own;
  const organization = await Organization.findById(organizationId).select("approvedNameTerms");
  return [...own, ...(organization?.approvedNameTerms ?? [])];
}

function unapproved(text: string, approved: string[]): string[] {
  return restrictedTerms(text).filter((term) => !allApproved([term], approved));
}

/** Refuses to hold a name for whoever can't ask for one. */
async function assertMayRequest(requester: NameRequester): Promise<void> {
  if (!requester) throw new HttpError(403, "name_needs_review");
  const emails = await getVerifiedEmails(requester.clerkUserId);
  if (emails.length === 0) throw new HttpError(403, "email_not_verified");
}

function newReview(fields: { name?: string; linkName?: string }, terms: string[], requester: NameRequester): NameReviewDoc {
  return { ...fields, terms, status: "pending", requestedAt: new Date(), requestedBy: requester?.userId };
}

/**
 * For a new organization or account: the review its name needs, if any (after checking the
 * requester may ask for it). Create it with `provisionalName` and this review, then call
 * `announceNameReview`.
 */
export async function reviewForNewName(
  name: string,
  requester: NameRequester,
  organizationId?: Types.ObjectId,
): Promise<NameReviewDoc | undefined> {
  const terms = unapproved(name, await approvedTermsOf({ kind: "new", organizationId }));
  if (!terms.length) return undefined;
  await assertMayRequest(requester);
  return newReview({ name }, terms, requester);
}

/**
 * Applies a change of name or link to the document, holding back what needs review in its
 * `nameReview`. Saves nothing; returns whether there is something new for the admins to review,
 * so the caller calls `announceNameReview` once it saved.
 */
export async function applyNameChange(target: NameTarget, change: NameChange, requester: NameRequester): Promise<boolean> {
  const { doc } = target;
  const approved = await approvedTermsOf(target);
  const previous = doc.nameReview?.status === "pending" ? doc.nameReview : undefined;
  const wanted: { name?: string; linkName?: string } = { name: previous?.name, linkName: previous?.linkName };
  let fresh = false;
  let touched = false;

  // The profile form sends the name it has each time: that changes nothing, nor gives up the one that waits.
  if (change.name !== undefined && change.name !== doc.name) {
    touched = true;
    if (unapproved(change.name, approved).length) {
      fresh ||= change.name !== previous?.name;
      wanted.name = change.name;
    } else {
      doc.name = change.name;
      wanted.name = undefined;
    }
  }

  if (target.kind === "account" && change.linkName !== undefined) {
    const account = target.doc;
    const link = change.linkName;
    if (link && unapproved(ownLinkPart(account, link), approved).length) {
      if (link !== account.linkName) {
        touched = true;
        // The same checks as using it (format, free, organization verified), without using it yet.
        const before = { linkName: account.linkName, formerLinkNames: account.formerLinkNames };
        await applyLinkName(account, link);
        account.linkName = before.linkName;
        account.formerLinkNames = before.formerLinkNames;
        fresh ||= link !== previous?.linkName;
        wanted.linkName = link;
      }
    } else {
      touched ||= wanted.linkName !== undefined || link !== (account.linkName ?? null);
      await applyLinkName(account, link);
      wanted.linkName = undefined;
    }
  }

  if (!touched) return false;
  if (fresh) await assertMayRequest(requester);
  if (wanted.name === undefined && wanted.linkName === undefined) {
    // Nothing waits; asking for another name also puts a rejection away.
    doc.nameReview = undefined;
    return false;
  }
  const texts = [wanted.name, wanted.linkName && target.kind === "account" ? ownLinkPart(target.doc, wanted.linkName) : undefined];
  const terms = [...new Set(texts.flatMap((text) => (text ? unapproved(text, approved) : [])))];
  doc.nameReview =
    fresh || !previous
      ? newReview(wanted, terms, requester)
      : { ...wanted, terms, status: "pending", requestedAt: previous.requestedAt, requestedBy: previous.requestedBy };
  return fresh;
}

/** What of a link the account chose: all of it, or the channel after its organization's part. */
function ownLinkPart(account: HydratedDocument<AccountDoc>, link: string): string {
  return account.ownerType === "organization" ? splitLinkName(link).channel : link;
}

/** Tells the platform admins there is a name to review. Call it after saving. */
export async function announceNameReview(target: NameTarget): Promise<void> {
  await enqueue({ name: "nameReviewRequest", data: { kind: target.kind, id: String(target.doc._id) } });
}

/** Uses what was asked for: name and link. Saves the document. */
async function useRequested(doc: HydratedDocument<OrganizationDoc> | HydratedDocument<AccountDoc>, review: NameReviewDoc) {
  if (review.name) doc.name = review.name;
  if (review.linkName) await applyLinkName(doc as HydratedDocument<AccountDoc>, review.linkName);
  doc.approvedNameTerms = [...new Set([...(doc.approvedNameTerms ?? []), ...review.terms])];
  doc.nameReview = undefined;
  try {
    await doc.save();
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new HttpError(409, "link_name_taken");
    throw err;
  }
}

/** A platform admin approves or rejects the name a target asked for. */
export async function decideName(target: NameTarget, action: NameDecision, adminId: Types.ObjectId, note?: string) {
  const review = target.doc.nameReview;
  if (!review || review.status !== "pending") throw new HttpError(409, "no_name_review");
  const asked = review.name ?? review.linkName!;
  const renames = Boolean(review.name);

  if (action === "approve") {
    await useRequested(target.doc, review);
    if (target.kind === "organization") {
      await approveWaitingAccounts(target.doc);
      // Its accounts' links start with its name once it is verified.
      if (renames) await relinkOrganizationAccounts(target.doc);
    }
  } else {
    review.status = "rejected";
    review.decisionNote = note || undefined;
    review.decidedAt = new Date();
    review.decidedBy = adminId;
    await target.doc.save();
  }

  await enqueue({
    name: "nameReviewDecision",
    data: { kind: target.kind, id: String(target.doc._id), name: asked, action, note: note || undefined },
  });
}

/** Accounts of the organization that waited only for brands it has now: the first one, named like it, at least. */
async function approveWaitingAccounts(organization: HydratedDocument<OrganizationDoc>) {
  const accounts = await Account.find({ organizationId: organization._id, "nameReview.status": "pending" });
  for (const account of accounts) {
    const review = account.nameReview!;
    if (!allApproved(review.terms, [...(account.approvedNameTerms ?? []), ...(organization.approvedNameTerms ?? [])])) {
      continue;
    }
    try {
      await useRequested(account, { name: review.name, linkName: review.linkName, terms: [], status: "pending", requestedAt: review.requestedAt });
    } catch (err) {
      // Its link was taken meanwhile: it stays for a platform admin to decide.
      if (!(err instanceof HttpError)) throw err;
    }
  }
}

// ---- Notifications, sent in the background ------------------------------------------------

export interface NameReviewNotice {
  kind: NameTarget["kind"];
  id: string;
}
export interface NameDecisionNotice extends NameReviewNotice {
  name: string;
  action: NameDecision;
  note?: string;
}

async function findTarget({ kind, id }: NameReviewNotice): Promise<NameTarget | null> {
  if (kind === "organization") {
    const doc = await Organization.findById(id);
    return doc && { kind, doc };
  }
  const doc = await Account.findById(id);
  return doc && { kind, doc };
}

export async function notifyAdminsOfNameReview(notice: NameReviewNotice): Promise<void> {
  const target = await findTarget(notice);
  const review = target?.doc.nameReview;
  if (!target || review?.status !== "pending") return;
  const recipients = await adminRecipients();
  if (recipients.length === 0) {
    logger.warn("a name waits for review but there is nobody to notify (set ADMIN_NOTIFY_EMAILS)");
  }
  await enqueueOrThrow(
    ...recipients.map((recipient) => ({
      name: "nameReviewRequestEmail" as const,
      data: {
        ...recipient,
        currentName: target.doc.name,
        name: review.name,
        linkName: review.linkName,
        terms: review.terms,
        link: `${env.webBaseUrl}/admin/names`,
      },
    })),
  );
}

/** The organization's admins for an organization or its accounts; the owner for a personal account. */
async function ownerRecipients(target: NameTarget): Promise<Recipient[]> {
  const organizationId = target.kind === "organization" ? target.doc._id : target.doc.organizationId;
  const userIds = organizationId
    ? (await OrganizationMember.find({ organizationId, role: "admin" })).map((m) => m.userId)
    : target.kind === "account" && target.doc.ownerUserId
      ? [target.doc.ownerUserId]
      : [];
  const users = await User.find({ _id: { $in: userIds } });
  const recipients = await Promise.all(
    users.map(async ({ clerkUserId, language }) => ({ to: await firstVerifiedEmail(clerkUserId), language })),
  );
  return recipients.flatMap(({ to, language }) => (to ? [{ to, language }] : []));
}

export async function notifyOwnersOfNameDecision(notice: NameDecisionNotice): Promise<void> {
  const target = await findTarget(notice);
  if (!target) return;
  const link =
    target.kind === "organization"
      ? `${env.webBaseUrl}/panel/organizations/${notice.id}/profile`
      : `${env.webBaseUrl}/panel/accounts/${notice.id}`;
  const recipients = await ownerRecipients(target);
  await enqueueOrThrow(
    ...recipients.map((recipient) => ({
      name: "nameReviewDecisionEmail" as const,
      data: { ...recipient, name: notice.name, action: notice.action, note: notice.note, link },
    })),
  );
}
