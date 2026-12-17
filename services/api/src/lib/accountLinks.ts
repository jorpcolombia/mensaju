import { randomInt } from "node:crypto";
import type { HydratedDocument, Types } from "mongoose";
import { Account, Organization } from "@messages/db";
import type { AccountDoc, OrganizationDoc } from "@messages/db";
import {
  isLinkName,
  LINK_NAME_MAX,
  type LinkNameCheckResponse,
  RANDOM_LINK_NAME_LENGTH,
  splitLinkName,
  toLinkName,
} from "@messages/shared-types";
import { HttpError } from "./httpError.js";

/**
 * The public links of organization accounts. While the organization is not verified each of its
 * accounts gets a random one, so an unverified organization can't hand out a link that reads like
 * someone else's. Once verified they are /m/<organization>/<channel>: the organization's name, and
 * the channel its admins choose (the account's name to begin with). A link that changes keeps
 * opening the account: the old name goes to `formerLinkNames`.
 */

/** No 0/o or 1/l, which are read wrong when the link is copied by hand. */
const RANDOM_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

export function randomLinkName(): string {
  let name = "";
  for (let i = 0; i < RANDOM_LINK_NAME_LENGTH; i++)
    name += RANDOM_ALPHABET[randomInt(RANDOM_ALPHABET.length)];
  return name;
}

/** `base`, else `base-2`, `base-3`…, whichever `isFree` lets through, never longer than a link name. */
async function firstFree(
  base: string,
  isFree: (name: string) => Promise<boolean>,
): Promise<string> {
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? "" : `-${n}`;
    const name = `${base.slice(0, LINK_NAME_MAX - suffix.length).replace(/-$/, "")}${suffix}`;
    if (await isFree(name)) return name;
  }
}

/** Something a link accepts, even from a name with no letters or numbers in it. */
function baseName(text: string, fallback: string): string {
  const name = toLinkName(text);
  return isLinkName(name) ? name : fallback;
}

/** Nobody else has it, now or before: a name another account left still opens that one. */
async function linkNameIsFree(linkName: string, accountId?: Types.ObjectId): Promise<boolean> {
  return !(await Account.exists({
    $or: [{ linkName }, { formerLinkNames: linkName }],
    ...(accountId ? { _id: { $ne: accountId } } : {}),
  }));
}

async function randomFreeLinkName(): Promise<string> {
  for (;;) {
    const name = randomLinkName();
    if (await linkNameIsFree(name)) return name;
  }
}

/** Gives the account a new link, keeping the one it had working. */
function relink(account: HydratedDocument<AccountDoc>, linkName: string): void {
  if (account.linkName === linkName) return;
  const former = (account.formerLinkNames ?? []).filter((name) => name !== linkName);
  if (account.linkName && !former.includes(account.linkName)) former.push(account.linkName);
  account.formerLinkNames = former.length ? former : undefined;
  account.linkName = linkName;
}

/** The organization's part of its accounts' links, from its name; given only once it is verified. */
async function organizationLinkName(
  organization: HydratedDocument<OrganizationDoc>,
): Promise<string> {
  const base = baseName(organization.name, "org");
  const current = organization.linkName;
  // A name that already follows the organization's (acme, or acme-2 if acme was taken) stays.
  if (current && (current === base || current.startsWith(`${base}-`))) return current;
  return firstFree(
    base,
    async (name) =>
      !(await Organization.exists({ linkName: name, _id: { $ne: organization._id } })),
  );
}

/** "<organization>/<channel>", with the channel made free inside the organization. */
async function channelLinkName(
  organizationLink: string,
  channel: string,
  accountId?: Types.ObjectId,
): Promise<string> {
  const name = await firstFree(channel, (c) =>
    linkNameIsFree(`${organizationLink}/${c}`, accountId),
  );
  return `${organizationLink}/${name}`;
}

/** The link a new account of the organization starts with. */
export async function newOrganizationAccountLinkName(
  organization: HydratedDocument<OrganizationDoc>,
  accountName: string,
) {
  if (organization.approvalStatus !== "approved" || !organization.linkName)
    return randomFreeLinkName();
  return channelLinkName(organization.linkName, baseName(accountName, "canal"));
}

/**
 * Brings the links of a verified organization's accounts in line with its name: on being
 * verified and on being renamed. Accounts that were already under it keep their channel.
 */
export async function relinkOrganizationAccounts(
  organization: HydratedDocument<OrganizationDoc>,
): Promise<void> {
  if (organization.approvalStatus !== "approved") return;
  const organizationLink = await organizationLinkName(organization);
  const previous = organization.linkName;
  if (previous !== organizationLink) {
    organization.linkName = organizationLink;
    await organization.save();
  }
  const accounts = await Account.find({
    ownerType: "organization",
    organizationId: organization._id,
  });
  for (const account of accounts) {
    const parts = account.linkName ? splitLinkName(account.linkName) : undefined;
    const under = parts?.organization && parts.organization === previous;
    if (under && previous === organizationLink) continue;
    const channel = under ? parts!.channel : baseName(account.name, "canal");
    relink(account, await channelLinkName(organizationLink, channel, account._id));
    await account.save();
  }
}

/**
 * Gives an organization account without a link the one it should have: what the accounts from
 * before this rule get the first time.
 */
export async function ensureOrganizationAccountLink(
  account: HydratedDocument<AccountDoc>,
  organization: HydratedDocument<OrganizationDoc>,
): Promise<void> {
  if (organization.approvalStatus === "approved") return relinkOrganizationAccounts(organization);
  if (account.linkName && !splitLinkName(account.linkName).organization) {
    // A name chosen before the rule: it stays working, but the link is a random one now.
    relink(account, await randomFreeLinkName());
  } else if (!account.linkName) {
    account.linkName = await randomFreeLinkName();
  } else {
    return;
  }
  await account.save();
}

/**
 * What PATCH asks for the link name of an account. An individual account chooses it whole. An
 * organization account chooses only its channel, and only once the organization is verified;
 * "<organization>/<channel>" is accepted too, if the organization part is its own.
 */
export async function applyLinkName(
  account: HydratedDocument<AccountDoc>,
  wanted: string | null,
): Promise<void> {
  if (account.ownerType !== "organization") {
    if (wanted !== null && !isLinkName(wanted)) throw new HttpError(400, "invalid_link_name");
    if (wanted !== null && !(await linkNameIsFree(wanted, account._id)))
      throw new HttpError(409, "link_name_taken");
    if (wanted === null) {
      account.linkName = undefined;
      account.formerLinkNames = undefined;
    } else {
      relink(account, wanted);
    }
    return;
  }
  const organizationLink = await verifiedOrganizationLink(account);
  let channel = wanted ?? baseName(account.name, "canal");
  const parts = splitLinkName(channel);
  if (parts.organization !== undefined) {
    if (parts.organization !== organizationLink) throw new HttpError(400, "invalid_link_name");
    channel = parts.channel;
  }
  if (!isLinkName(channel)) throw new HttpError(400, "invalid_link_name");
  const linkName = `${organizationLink}/${channel}`;
  if (wanted !== null && !(await linkNameIsFree(linkName, account._id)))
    throw new HttpError(409, "link_name_taken");
  relink(
    account,
    wanted === null ? await channelLinkName(organizationLink, channel, account._id) : linkName,
  );
}

/**
 * The first part of an organization account's link, which it can choose behind only once the
 * organization is verified (409 before).
 */
async function verifiedOrganizationLink(account: HydratedDocument<AccountDoc>): Promise<string> {
  const organization = await Organization.findById(account.organizationId);
  if (organization?.approvalStatus !== "approved")
    throw new HttpError(409, "link_name_requires_verification");
  if (!organization.linkName) {
    // Verified before this rule: its accounts get their links now, this one included.
    await relinkOrganizationAccounts(organization);
    const fresh = await Account.findById(account._id).select("linkName formerLinkNames");
    account.linkName = fresh?.linkName;
    account.formerLinkNames = fresh?.formerLinkNames;
  }
  if (!organization.linkName) throw new HttpError(409, "link_name_requires_verification");
  return organization.linkName;
}

/**
 * Whether the name the form has is free, and one that is: the wanted one made valid, or the
 * account's name, with -2, -3… until nobody has it. For an organization account both are the
 * channel, under its organization's part.
 */
export async function checkLinkName(
  account: HydratedDocument<AccountDoc>,
  wanted?: string,
): Promise<LinkNameCheckResponse> {
  const organizationLink =
    account.ownerType === "organization" ? await verifiedOrganizationLink(account) : undefined;
  const full = (name: string) => (organizationLink ? `${organizationLink}/${name}` : name);
  const isFree = (name: string) => linkNameIsFree(full(name), account._id);
  const typed = wanted?.trim().toLowerCase();
  const base =
    typed && isLinkName(toLinkName(typed)) ? toLinkName(typed) : baseName(account.name, "canal");
  const suggestion = await firstFree(base, isFree);
  return {
    ...(typed ? { wanted: typed, available: isLinkName(typed) && (await isFree(typed)) } : {}),
    prefix: organizationLink ? `${organizationLink}/` : "",
    suggestion,
  };
}

/** The account behind a link: by its name, by a name it had, or by its id. */
export async function findAccountByLink(
  name: string,
): Promise<HydratedDocument<AccountDoc> | null> {
  return (
    (await Account.findOne({ linkName: name })) ??
    (await Account.findOne({ formerLinkNames: name }).sort({ updatedAt: -1 })) ??
    (/^[0-9a-f]{24}$/.test(name) ? await Account.findById(name) : null)
  );
}
