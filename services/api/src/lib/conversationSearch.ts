import { Account, Conversation, Customer, CustomerIdentifier, Message } from "@messages/db";
import type { Request } from "express";
import { Types } from "mongoose";
import { incrWithTtl } from "./counter.js";
import { HttpError } from "./httpError.js";

/**
 * Fewer digits would let staff work out, a digit at a time, the number of a customer who
 * never shared it with them.
 */
const MIN_PHONE_DIGITS = 7;
const MAX_TEXT_MATCHES = 500;
const SNIPPET_LENGTH = 120;

const VARIANTS = ["aáàäâã", "eéèëê", "iíìïî", "oóòöôõ", "uúùüû", "nñ", "cç"].map((v) => v + v.toUpperCase());

/** Literal, case- and accent-insensitive pattern: "jose" finds "José". */
export function searchPattern(query: string): string {
  const plain = query.normalize("NFD").replace(/\p{M}/gu, "");
  return [...plain]
    .map((ch) => {
      const variants = VARIANTS.find((v) => v.includes(ch));
      return variants ? `[${variants}]` : ch.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
    })
    .join("");
}

/** The part of a long message around the match. */
export function snippet(text: string, pattern: string): string {
  const at = text.search(new RegExp(pattern, "i"));
  const start = at > SNIPPET_LENGTH / 2 ? at - 30 : 0;
  const end = start + SNIPPET_LENGTH;
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

/**
 * Finds conversations of `accountIds` by the customer's name, the account's identifier for them, their phone number or what was
 * written. Returns the filter to add to the query and, per conversation, the latest matching text.
 */
export async function searchConversations(accountIds: string[], query: string) {
  const pattern = searchPattern(query);
  const any: Record<string, unknown>[] = [
    { customerName: { $regex: pattern, $options: "i" } },
    // The account's own identifier for the contact, whole: "123" doesn't find "41234".
    { externalId: { $regex: `^${pattern}$`, $options: "i" } },
  ];
  // Or by the name they gave in their own profile.
  const named = await Conversation.aggregate<{ _id: Types.ObjectId }>([
    { $match: { accountId: { $in: accountIds.map((id) => new Types.ObjectId(id)) } } },
    {
      $lookup: {
        from: Customer.collection.name,
        localField: "customerId",
        foreignField: "_id",
        pipeline: [{ $match: { displayName: { $regex: pattern, $options: "i" } } }, { $project: { _id: 1 } }],
        as: "customer",
      },
    },
    { $match: { "customer.0": { $exists: true } } },
    { $project: { _id: 1 } },
  ]);
  if (named.length) any.push({ _id: { $in: named.map((c) => c._id) } });

  const digits = query.replace(/\D/g, "");
  if (digits.length >= MIN_PHONE_DIGITS && /^[\d\s()+.-]+$/.test(query)) {
    // Matching the end makes the country code optional. Only the phones of the customers of these
    // accounts are looked at (by `customerId`, indexed), never the whole collection.
    const phoned = await Conversation.aggregate<{ _id: Types.ObjectId }>([
      { $match: { accountId: { $in: accountIds.map((id) => new Types.ObjectId(id)) } } },
      {
        $lookup: {
          from: CustomerIdentifier.collection.name,
          localField: "customerId",
          foreignField: "customerId",
          pipeline: [
            { $match: { type: "phone", value: { $regex: `${digits}$` } } },
            { $project: { _id: 1 } },
          ],
          as: "phone",
        },
      },
      { $match: { "phone.0": { $exists: true } } },
      { $project: { _id: 1 } },
    ]);
    if (phoned.length) any.push({ _id: { $in: phoned.map((c) => c._id) } });
  }

  const matches = await Message.aggregate<{ _id: Types.ObjectId; text: string }>([
    {
      $match: {
        accountId: { $in: accountIds.map((id) => new Types.ObjectId(id)) },
        text: { $regex: pattern, $options: "i" },
      },
    },
    { $sort: { createdAt: -1 } },
    { $group: { _id: "$conversationId", text: { $first: "$text" }, at: { $first: "$createdAt" } } },
    { $sort: { at: -1 } },
    { $limit: MAX_TEXT_MATCHES },
  ]);
  any.push({ _id: { $in: matches.map((m) => m._id) } });

  return {
    filter: { $or: any },
    textById: new Map(matches.map((m) => [String(m._id), snippet(m.text, pattern)])),
  };
}

/** Inbox-wide searches each person or API token may make in a minute (MCP has its own, lower). */
export const INBOX_SEARCHES_PER_MINUTE = 30;

/**
 * Counts an inbox-wide search of the requester, or throws `429 too_many_searches`. Counted in Redis,
 * so it holds across copies of the service.
 */
export async function takeInboxSearch(req: Request): Promise<void> {
  const identity = req.apiToken ? `token:${req.apiToken._id}` : req.user ? `user:${req.user._id}` : `customer:${req.customerId}`;
  const count = await incrWithTtl(`ratelimit:inbox-search:${identity}`, 60);
  if (count > INBOX_SEARCHES_PER_MINUTE) throw new HttpError(429, "too_many_searches");
}

/** Narrows account ids to those of one organization. */
export async function accountIdsOfOrganization(accountIds: string[], organizationId: string): Promise<string[]> {
  const accounts = await Account.find({ _id: { $in: accountIds }, organizationId }).select("_id");
  return accounts.map((a) => String(a._id));
}
