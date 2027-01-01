import { Account, Conversation, Customer, Message, type ConversationDoc, type MessageDoc } from "@messages/db";
import type { Conversation as ConversationDto, ListConversationsResponse } from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import type { z } from "zod";
import { isStaff } from "../middleware/requester.js";
import { getApprovalStatuses } from "./accessControl.js";
import { accountAvatars } from "./avatars.js";
import { staffAccountIds } from "./conversationAccess.js";
import { listPreferences, type Preference } from "./conversationPreferences.js";
import { accountIdsOfOrganization, searchConversations } from "./conversationSearch.js";
import { toConversationDto } from "./dto.js";
import { HttpError } from "./httpError.js";
import type { listConversationsQuerySchema } from "./schemas.js";

/** The account's identifier for a contact names only one: `409 external_id_taken` when another has it. */
export async function assertExternalIdFree(
  accountId: Types.ObjectId,
  externalId: string,
  conversationId?: Types.ObjectId,
): Promise<void> {
  const other = await Conversation.exists({ accountId, externalId, _id: { $ne: conversationId } });
  if (other) throw new HttpError(409, "external_id_taken");
}

/** For a save that lost a race to give the same identifier to two contacts. */
export function externalIdTaken(err: unknown): never {
  const duplicate = err as { code?: number; keyPattern?: Record<string, unknown> };
  if (duplicate.code === 11000 && duplicate.keyPattern?.externalId) throw new HttpError(409, "external_id_taken");
  throw err;
}

/** Longer than storing a message and then its conversation (`storeMessage`) ever takes. */
const STORING_MS = 10_000;

/**
 * Leaves out of the unread count a message just stored whose conversation does not say so yet: the
 * row would go out with the old `lastMessageAt`, and the realtime event would count it again.
 */
function alreadyInConversation(conversations: HydratedDocument<ConversationDoc>[]) {
  return [
    { createdAt: { $lt: new Date(Date.now() - STORING_MS) } },
    ...conversations.flatMap((c) =>
      c.lastMessageAt ? { conversationId: c._id, createdAt: { $lte: c.lastMessageAt } } : [],
    ),
  ];
}

/**
 * Adds what each side needs to recognise a thread: unread count, account, how far the last message
 * got, their own preferences and (staff only) the customer's name.
 */
export async function presentConversations(
  conversations: HydratedDocument<ConversationDoc>[],
  staff: boolean,
  preferences: Preference[],
): Promise<ConversationDto[]> {
  // Independent queries go out together: each round trip to the database costs more than the query.
  const accountIds = [...new Set(conversations.map((c) => String(c.accountId)))];
  const shown = new Set(conversations.map((c) => String(c._id)));
  const markedFrom = preferences.filter((p) => p.unreadFrom && shown.has(String(p.conversationId)));
  const [counts, [accounts, avatars, statuses], last, fromCounts] = await Promise.all([
    // Unread = messages from the other party that the requester has not read.
    Message.aggregate<{ _id: unknown; count: number }>([
      {
        $match: {
          conversationId: { $in: conversations.map((c) => c._id) },
          senderType: staff ? "customer" : "agent",
          status: { $ne: "read" },
          deletedAt: { $exists: false },
          $or: alreadyInConversation(conversations),
        },
      },
      { $group: { _id: "$conversationId", count: { $sum: 1 } } },
    ]),
    Account.find({ _id: { $in: accountIds } }).then(
      async (accounts) =>
        [accounts, ...(await Promise.all([accountAvatars(accounts), getApprovalStatuses(accounts)]))] as const,
    ),
    Message.find({
      _id: { $in: conversations.flatMap((c) => c.lastMessageId ?? []) },
      deletedAt: { $exists: false },
    }).select("conversationId senderType status receiptHidden"),
    // Marked unread from a message on: what the other party wrote since then counts too.
    markedFrom.length
      ? Message.aggregate<{ _id: unknown; count: number }>([
          {
            $match: {
              $or: markedFrom.map((p) => ({ conversationId: p.conversationId, createdAt: { $gte: p.unreadFrom } })),
              senderType: staff ? "customer" : "agent",
              deletedAt: { $exists: false },
            },
          },
          { $group: { _id: "$conversationId", count: { $sum: 1 } } },
        ])
      : [],
  ]);
  const unreadById = new Map(counts.map((c) => [String(c._id), c.count]));
  for (const c of fromCounts) {
    unreadById.set(String(c._id), Math.max(c.count, unreadById.get(String(c._id)) ?? 0));
  }
  const accountById = new Map(accounts.map((a) => [String(a._id), a]));
  const avatarById = new Map(accounts.map((a, i) => [String(a._id), avatars[i]!.url]));
  const verified = new Set(accounts.filter((_, i) => statuses[i] === "approved").map((a) => String(a._id)));
  const lastById = new Map(last.map((m) => [String(m.conversationId), m]));
  const preferenceById = new Map(preferences.map((p) => [String(p.conversationId), p]));
  // Teams see the name each customer gave and when they were last here, unless they hide it.
  const customers = staff
    ? await Customer.find({ _id: { $in: conversations.map((c) => c.customerId) } }).select(
        "displayName lastSeenAt hideLastSeen",
      )
    : [];
  const customerById = new Map(customers.map((s) => [String(s._id), s]));
  const lastSeen = (id: string) => {
    const customer = customerById.get(id);
    return customer?.hideLastSeen ? undefined : customer?.lastSeenAt?.toISOString();
  };

  return conversations.map((c) => ({
    ...toConversationDto(c, unreadById.get(String(c._id)) ?? 0),
    ...presentPreference(preferenceById.get(String(c._id))),
    lastMessage: presentLastMessage(lastById.get(String(c._id)), staff),
    customerLastSeenAt: staff ? lastSeen(String(c.customerId)) : undefined,
    accountName: accountById.get(String(c.accountId))?.name,
    accountAvatarUrl: avatarById.get(String(c.accountId)),
    accountVerified: verified.has(String(c.accountId)),
    customerName: staff ? c.customerName : undefined,
    customerProfileName: staff ? customerById.get(String(c.customerId))?.displayName : undefined,
    customerPhone: staff ? c.customerPhone : undefined,
    externalId: staff ? c.externalId : undefined,
    labelIds: staff && c.labelIds?.length ? c.labelIds.map(String) : undefined,
  }));
}

function presentPreference(p: Preference | undefined) {
  return {
    pinned: Boolean(p?.pinnedAt),
    archived: Boolean(p?.archived),
    muted: Boolean(p?.muted),
    markedUnread: p?.markedUnread || undefined,
    unreadFromMessageId: p?.markedUnread && p.unreadFromMessageId ? String(p.unreadFromMessageId) : undefined,
  };
}

function presentLastMessage(
  m: Pick<MessageDoc, "senderType" | "status" | "receiptHidden"> | undefined,
  staff: boolean,
): ConversationDto["lastMessage"] {
  return m && { senderType: m.senderType, status: staff && m.receiptHidden ? "delivered" : m.status };
}

/**
 * Where the next page of an inbox starts: the last conversation's date and id, because several
 * conversations can share a millisecond (a broadcast writes to hundreds at once) and a date alone
 * would skip some of them. `<ISO date>_<id>`; a date alone is still read, as cursors used to be.
 */
export function conversationCursor(c: Pick<ConversationDoc, "lastMessageAt"> & { _id: Types.ObjectId }): string | undefined {
  return c.lastMessageAt ? `${c.lastMessageAt.toISOString()}_${c._id}` : undefined;
}

/** The conditions that leave out everything up to and including the cursor, for a list sorted by `CONVERSATION_ORDER`. */
export function afterCursor(cursor: string): Record<string, unknown> {
  const [at, id] = cursor.split("_");
  const date = new Date(at!);
  if (!id) return { lastMessageAt: { $lt: date } };
  return { $or: [{ lastMessageAt: { $lt: date } }, { lastMessageAt: date, _id: { $lt: new Types.ObjectId(id) } }] };
}

/** Newest first; the id breaks ties, so the order (and the cursor) is the same every time. */
export const CONVERSATION_ORDER = { lastMessageAt: -1, _id: -1 } as const;

/** Adds the cursor to a filter that may have an `$or` of its own (a search does). */
function withCursor(filter: Record<string, unknown>, before: string | undefined): Record<string, unknown> {
  if (!before) return filter;
  const and = Array.isArray(filter.$and) ? filter.$and : [];
  return { ...filter, $and: [...and, afterCursor(before)] };
}

/** A page of the requester's inbox, newest first. Shared by the REST route and the MCP server. */
export async function listConversations(
  req: Request,
  {
    limit,
    before,
    accountId,
    organizationId,
    q,
    labelId,
    externalId,
    archived,
    requests,
    blocked,
  }: z.output<typeof listConversationsQuerySchema>,
): Promise<ListConversationsResponse> {
  const staff = isStaff(req);

  let filter: Record<string, unknown> = {};
  let textById: Map<string, string> | undefined;
  // What the requester may read and their own preferences don't depend on each other.
  const [ids, preferences] = await Promise.all([
    staff ? staffAccountIds(req, "messages:read") : null,
    listPreferences(req),
  ]);
  if (staff) {
    // Staff see the conversations of every account they may read, or of one account or organization.
    let readable = ids!;
    if (accountId) readable = readable.filter((id) => id === accountId);
    if (organizationId) readable = await accountIdsOfOrganization(readable, organizationId);
    filter.accountId = { $in: readable };
    if (labelId) filter.labelIds = new Types.ObjectId(labelId);
    if (externalId) filter.externalId = externalId;
    if (q) {
      const search = await searchConversations(readable, q);
      filter = { ...filter, ...search.filter };
      textById = search.textById;
    }
  } else {
    filter.customerId = req.customerId;
    // Requests and blocked accounts are listed apart, each on its own.
    if (requests || blocked) return listCustomerApart(req, filter, { limit, before, blocked: Boolean(blocked) });
    filter.requestedAt = { $exists: false };
    filter.blockedAt = { $exists: false };
  }

  // A search looks everywhere and goes by date. The list keeps the archived ones apart, and the
  // pinned ones on top of the first page whatever their date.
  const archivedIds = preferences.filter((p) => p.archived).map((p) => p.conversationId);
  const pinnedIds = q || archived || externalId ? [] : preferences.filter((p) => p.pinnedAt).map((p) => p.conversationId);
  const firstPage = !before && !q && !archived && !externalId;

  let pageFilter: Record<string, unknown> = { ...filter };
  // Looking for one contact by its identifier finds it wherever it is, archived too.
  if (!q && !externalId) pageFilter._id = archived ? { $in: archivedIds } : { $nin: [...archivedIds, ...pinnedIds] };
  pageFilter = withCursor(pageFilter, before);

  // The page and what goes with the first one (pinned on top, how many archived and requests) at once.
  const [found, archivedCount, requestCount, page] = await Promise.all([
    firstPage && pinnedIds.length ? Conversation.find({ ...filter, _id: { $in: pinnedIds } }) : [],
    firstPage ? Conversation.countDocuments({ ...filter, _id: { $in: archivedIds } }) : undefined,
    firstPage && !staff
      ? Conversation.countDocuments({
          customerId: req.customerId,
          requestedAt: { $exists: true },
          blockedAt: { $exists: false },
        })
      : undefined,
    Conversation.find(pageFilter)
      .sort(CONVERSATION_ORDER)
      .limit(limit + 1),
  ]);
  const pinned = pinnedIds.flatMap((id) => found.find((c) => c._id.equals(id)) ?? []);
  const hasMore = page.length > limit;
  const conversations = page.slice(0, limit);

  const last = conversations[conversations.length - 1];
  return {
    archivedCount,
    requestCount,
    conversations: (await presentConversations([...pinned, ...conversations], staff, preferences)).map((c) => ({
      ...c,
      matchedText: textById?.get(c.id),
    })),
    nextCursor: hasMore && last ? conversationCursor(last) : undefined,
  };
}

/** A customer's message requests, or the accounts they blocked, newest first. */
async function listCustomerApart(
  req: Request,
  filter: Record<string, unknown>,
  { limit, before, blocked }: { limit: number; before?: string; blocked: boolean },
): Promise<ListConversationsResponse> {
  const query = withCursor(
    blocked
      ? { ...filter, blockedAt: { $exists: true } }
      : { ...filter, requestedAt: { $exists: true }, blockedAt: { $exists: false } },
    before,
  );
  const page = await Conversation.find(query)
    .sort(CONVERSATION_ORDER)
    .limit(limit + 1);
  const hasMore = page.length > limit;
  const conversations = page.slice(0, limit);
  const last = conversations[conversations.length - 1];
  const preferences = await listPreferences(req, conversations.map((c) => c._id));
  return {
    conversations: await presentConversations(conversations, false, preferences),
    nextCursor: hasMore && last ? conversationCursor(last) : undefined,
  };
}
