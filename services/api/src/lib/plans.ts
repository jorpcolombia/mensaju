import type { HydratedDocument, Types } from "mongoose";
import { Account as AccountModel, ApprovalAuditLog, Organization } from "@messages/db";
import type { AccountDoc, OrganizationDoc } from "@messages/db";
import { MAX_BROADCAST_MEMBERS, PLAN_LIMITS, PLAN_TIME_ZONE, type Plan, type PlanLimits, type PlanStatus } from "@messages/shared-types";
import { rateLimitScope } from "./accessControl.js";
import { HttpError } from "./httpError.js";
import { checkAndIncrementRateLimit, refundRateLimit } from "./rateLimit.js";
import { redis } from "./redis.js";

/** Who has the plan: an organization, shared by all its accounts, or a personal account. */
export type PlanOwner =
  | { kind: "organization"; doc: HydratedDocument<OrganizationDoc> }
  | { kind: "account"; doc: HydratedDocument<AccountDoc> };
type Account = HydratedDocument<AccountDoc>;

const DAY = 24 * 60 * 60;

function limitsOf(doc: Pick<OrganizationDoc, "plan" | "planLimits">): PlanLimits {
  if (doc.plan !== "enterprise") return PLAN_LIMITS[doc.plan ?? "free"];
  return {
    contactsPerMonth: doc.planLimits?.contactsPerMonth,
    messagesPerDay: doc.planLimits?.messagesPerDay,
    broadcastMembers: doc.planLimits?.broadcastMembers ?? MAX_BROADCAST_MEMBERS,
  };
}

/** The plan of an account: its organization's, or its own when personal. */
async function ownerOf(account: Account): Promise<Pick<OrganizationDoc, "plan" | "planLimits">> {
  if (!account.organizationId) return account;
  return (await Organization.findById(account.organizationId).select("plan planLimits")) ?? {};
}

/** How many people one broadcast list of the account may have. */
export async function broadcastMemberLimit(account: Account): Promise<number> {
  const { broadcastMembers } = limitsOf(await ownerOf(account));
  return Math.min(broadcastMembers ?? MAX_BROADCAST_MEMBERS, MAX_BROADCAST_MEMBERS);
}

/** Those there already are stay when the plan changes to a smaller one; only new ones are refused. */
export async function assertCanAddAccount(organization: HydratedDocument<OrganizationDoc>): Promise<void> {
  const { accounts } = limitsOf(organization);
  if (!accounts) return;
  const used = await AccountModel.countDocuments({ organizationId: organization._id });
  if (used >= accounts) throw new HttpError(409, "account_limit_reached");
}

/** Counters start over by having the date in their key. en-CA writes it as 2026-12-31. */
function usageKeys(scope: string, now = new Date()) {
  const today = now.toLocaleDateString("en-CA", { timeZone: PLAN_TIME_ZONE });
  return { messages: `plan:messages:${scope}:${today}`, contacts: `plan:contacts:${scope}:${today.slice(0, 7)}` };
}

// Checks and counts in one step, so that sends at the same time can't go over the limit.
// A customer who doesn't exist yet comes as "", and is added once created.
export const COUNT_SEND = `
local messages = tonumber(redis.call('GET', KEYS[1]) or '0')
if ARGV[1] ~= '' and messages >= tonumber(ARGV[1]) then return 'messages' end
local isNew = ARGV[3] == '' or redis.call('SISMEMBER', KEYS[2], ARGV[3]) == 0
if isNew and ARGV[2] ~= '' and redis.call('SCARD', KEYS[2]) >= tonumber(ARGV[2]) then return 'contacts' end
redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ${2 * DAY})
if ARGV[3] == '' or not isNew then return 'ok' end
redis.call('SADD', KEYS[2], ARGV[3])
redis.call('EXPIRE', KEYS[2], ${40 * DAY})
return 'new'
`;

export interface Reservation {
  /** Counts the customer, when they were created after reserving. */
  addContact(customerId: string): Promise<void>;
  /** Gives everything back: the message was not sent. */
  release(): Promise<void>;
}

/**
 * Counts a message the team is about to send to a customer, or throws a 429 with the limit in the
 * way: 20 an hour while unverified, and those of the plan. Without `customerId` it is a new one.
 */
export async function reserveSend(account: Account, unverified: boolean, customerId?: string): Promise<Reservation> {
  const scope = rateLimitScope(account);
  const limits = limitsOf(await ownerOf(account));

  if (unverified && !(await checkAndIncrementRateLimit(scope))) throw new HttpError(429, "rate_limit_exceeded");
  const refundHour = async () => {
    if (unverified) await refundRateLimit(scope).catch(() => {});
  };

  const keys = usageKeys(scope);
  let result: unknown;
  try {
    result = await redis.eval(
      COUNT_SEND,
      2,
      keys.messages,
      keys.contacts,
      String(limits.messagesPerDay ?? ""),
      String(limits.contactsPerMonth ?? ""),
      customerId ?? "",
    );
  } catch (err) {
    await refundHour();
    throw err;
  }
  if (result === "messages" || result === "contacts") {
    await refundHour();
    throw new HttpError(429, result === "messages" ? "daily_messages_exceeded" : "monthly_contacts_exceeded");
  }

  let added = result === "new" ? customerId : undefined;
  return {
    async addContact(id) {
      if (await redis.sadd(keys.contacts, id)) added = id;
      await redis.expire(keys.contacts, 40 * DAY);
    },
    async release() {
      await refundHour();
      await redis.decr(keys.messages).catch(() => {});
      if (added) await redis.srem(keys.contacts, added).catch(() => {});
    },
  };
}

export async function planStatus({ kind, doc }: PlanOwner): Promise<PlanStatus> {
  const keys = usageKeys(`${kind === "organization" ? "org" : "account"}:${doc._id}`);
  const [messages, contacts, accounts] = await Promise.all([
    redis.get(keys.messages),
    redis.scard(keys.contacts),
    kind === "organization" ? AccountModel.countDocuments({ organizationId: doc._id }) : undefined,
  ]);
  return {
    plan: doc.plan ?? "free",
    limits: limitsOf(doc),
    usage: { messagesToday: Number(messages ?? 0), contactsThisMonth: contacts, accounts },
  };
}

/** A platform admin changes the plan. What was already used this month and today still counts. */
export async function setPlan(
  owner: PlanOwner,
  plan: Plan,
  limits: PlanLimits | undefined,
  adminId: Types.ObjectId,
): Promise<void> {
  const { kind, doc } = owner;
  doc.plan = plan;
  doc.planLimits = plan === "enterprise" ? limits : undefined;
  await doc.save();
  const { contactsPerMonth, messagesPerDay, broadcastMembers } = limitsOf(doc);
  await ApprovalAuditLog.create({
    ...(kind === "organization" ? { organizationId: doc._id } : { accountId: doc._id }),
    adminId,
    action: "plan",
    previousStatus: doc.approvalStatus,
    newStatus: doc.approvalStatus,
    newPlan: plan,
    note:
      plan === "enterprise"
        ? `Contactos al mes: ${contactsPerMonth ?? "sin límite"}. Mensajes por día: ${messagesPerDay ?? "sin límite"}. Personas por lista de difusión: ${broadcastMembers}.`
        : undefined,
  });
}
