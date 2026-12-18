import {
  Account,
  BroadcastList,
  Conversation,
  CustomerIdentifier,
  Message,
  type AccountDoc,
  type BroadcastListDoc,
} from "@messages/db";
import { MAX_BROADCAST_LISTS } from "@messages/shared-types";
import type {
  Attachment,
  BroadcastList as BroadcastListDto,
  BroadcastListResponse,
  CreateBroadcastListRequest,
  GetBroadcastListResponse,
  ListBroadcastListsResponse,
  MatchBroadcastMembersRequest,
  MatchBroadcastMembersResponse,
  PresignAttachmentResponse,
  PresignBroadcastAttachmentRequest,
  ResolveCustomerRequest,
  SendBroadcastRequest,
  SendBroadcastResponse,
  UpdateBroadcastListRequest,
} from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { staffAccountIds, staffHasPermission } from "./conversationAccess.js";
import { presentConversations } from "./conversations.js";
import {
  attachmentKeyPrefix,
  broadcastKeyPrefix,
  findAttachmentProblemIn,
  isWithinLimit,
  matchesType,
} from "./attachmentLimits.js";
import { HttpError } from "./httpError.js";
import { normalizeIdentifier } from "./identity.js";
import { sendMessage } from "./messages.js";
import { broadcastMemberLimit } from "./plans.js";
import { buildBroadcastAttachmentKey, copyObject, deleteObject, getObjectSize, presignUpload } from "./s3.js";
import { logger } from "./logger.js";

// Broadcast lists: one account writes the same message to many of its customers (as many as its
// plan allows), each in their own conversation, so nobody in the list sees the others. Only staff
// or API tokens with `messages:send` on the account may see, change or use its lists, through the
// REST routes or the MCP tools.

type List = HydratedDocument<BroadcastListDoc>;

/** Answers that concern one member, not the whole list. */
const MEMBER_ERRORS = new Set(["blocked_by_customer", "request_pending"]);

/** Sends at the same time; reaches a full list in seconds without crowding the database. */
const CONCURRENCY = 10;

function toDto(list: List, accountName?: string): BroadcastListDto {
  return {
    id: String(list._id),
    accountId: String(list.accountId),
    accountName,
    name: list.name,
    memberCount: list.conversationIds.length,
    createdAt: list.createdAt.toISOString(),
    updatedAt: list.updatedAt.toISOString(),
  };
}

async function accountName(accountId: Types.ObjectId): Promise<string | undefined> {
  return (await Account.findById(accountId).select("name"))?.name;
}

/** A list of an account where the requester may send; 404 otherwise, so ids can't be probed. */
export async function loadBroadcastList(req: Request, id: string): Promise<List> {
  const list = Types.ObjectId.isValid(id) ? await BroadcastList.findById(id) : null;
  const account = list && (await Account.findById(list.accountId));
  if (!list || !account || !(await staffHasPermission(req, account, "messages:send"))) {
    throw new HttpError(404, "not_found");
  }
  return list;
}

/**
 * Every member must be a conversation of the list's own account, and there can't be more than the
 * plan allows. A list that already has more, from a bigger plan, keeps them but can't grow.
 */
async function assertMembers(
  account: HydratedDocument<AccountDoc>,
  conversationIds: string[],
  before = 0,
): Promise<void> {
  const limit = await broadcastMemberLimit(account);
  if (conversationIds.length > Math.max(limit, before)) {
    throw new HttpError(409, "broadcast_members_limit", undefined, { limit });
  }
  if (!conversationIds.length) return;
  const found = await Conversation.countDocuments({ _id: { $in: conversationIds }, accountId: account._id });
  if (found !== conversationIds.length) throw new HttpError(400, "invalid_members");
}

async function accountOf(list: List): Promise<HydratedDocument<AccountDoc>> {
  const account = await Account.findById(list.accountId);
  if (!account) throw new HttpError(404, "not_found");
  return account;
}

/**
 * The conversations of an account with the customers named by phone, email or ID document. Nobody
 * is created: who has no conversation with the account yet comes back in `notFound`, as sent.
 */
async function conversationsWith(
  accountId: Types.ObjectId,
  customers: ResolveCustomerRequest[],
): Promise<{ conversationIds: string[]; notFound: ResolveCustomerRequest[] }> {
  if (!customers.length) return { conversationIds: [], notFound: [] };
  const keyed = customers.map((c) => ({ ...c, key: normalizeIdentifier(c.type, c.value) }));
  const identifiers = await CustomerIdentifier.find({
    $or: keyed.map(({ type, key }) => ({ type, value: key })),
  }).select("type value customerId");
  const customerOf = new Map(identifiers.map((i) => [`${i.type}:${i.value}`, String(i.customerId)]));
  const conversations = await Conversation.find({
    accountId,
    customerId: { $in: [...new Set(customerOf.values())] },
  }).select("customerId");
  const conversationOf = new Map(conversations.map((c) => [String(c.customerId), String(c._id)]));
  const conversationIds: string[] = [];
  const notFound: ResolveCustomerRequest[] = [];
  for (const { type, value, key } of keyed) {
    const customerId = customerOf.get(`${type}:${key}`);
    const conversationId = customerId && conversationOf.get(customerId);
    if (conversationId) conversationIds.push(conversationId);
    else notFound.push({ type, value });
  }
  return { conversationIds, notFound };
}

/** Replaces the members, checking them. */
async function saveMembers(list: List, conversationIds: string[]): Promise<void> {
  await assertMembers(await accountOf(list), conversationIds, list.conversationIds.length);
  list.conversationIds = conversationIds.map((c) => new Types.ObjectId(c));
}

export async function listBroadcastLists(
  req: Request,
  accountId?: string,
): Promise<ListBroadcastListsResponse> {
  let ids = await staffAccountIds(req, "messages:send");
  if (accountId) ids = ids.filter((id) => id === accountId);
  const [lists, accounts] = await Promise.all([
    BroadcastList.find({ accountId: { $in: ids } }).sort({ name: 1 }),
    Account.find({ _id: { $in: ids } }),
  ]);
  const names = new Map(accounts.map((a) => [String(a._id), a.name]));
  const limits = await Promise.all(accounts.map(async (a) => [String(a._id), await broadcastMemberLimit(a)] as const));
  return {
    lists: lists.map((l) => toDto(l, names.get(String(l.accountId)))),
    maxMembers: Object.fromEntries(limits),
  };
}

export async function getBroadcastList(
  req: Request,
  id: string,
): Promise<GetBroadcastListResponse> {
  const list = await loadBroadcastList(req, id);
  const found = await Conversation.find({
    _id: { $in: list.conversationIds },
    accountId: list.accountId,
  });
  // In the order they were added.
  const conversations = list.conversationIds.flatMap(
    (cid) => found.find((c) => c._id.equals(cid)) ?? [],
  );
  const account = await accountOf(list);
  return {
    list: toDto(list, account.name),
    members: await presentConversations(conversations, true, []),
    maxMembers: await broadcastMemberLimit(account),
  };
}

/** The account whose lists the requester would change: a token's own, or the one asked for. */
async function sendingAccount(req: Request, requested?: string): Promise<HydratedDocument<AccountDoc>> {
  // A token's lists are always of its own account.
  const accountId = req.apiToken ? String(req.apiToken.accountId) : requested;
  if (!accountId) throw new HttpError(400, "accountId_required");
  const account = Types.ObjectId.isValid(accountId) ? await Account.findById(accountId) : null;
  // Same answer for "no such account" and "not yours".
  if (!account || !(await staffHasPermission(req, account, "messages:send"))) {
    throw new HttpError(403, "forbidden");
  }
  return account;
}

/**
 * Who of these people already has a conversation with the account, to put them in a list, as when
 * one is imported from a spreadsheet. Changes nothing.
 */
export async function matchBroadcastMembers(
  req: Request,
  input: MatchBroadcastMembersRequest,
): Promise<MatchBroadcastMembersResponse> {
  const account = await sendingAccount(req, input.accountId);
  const found = await conversationsWith(account._id, input.customers);
  const ids = [...new Set(found.conversationIds)];
  const conversations = await Conversation.find({ _id: { $in: ids }, accountId: account._id });
  const ordered = ids.flatMap((id) => conversations.find((c) => String(c._id) === id) ?? []);
  return { members: await presentConversations(ordered, true, []), notFound: found.notFound };
}

export async function createBroadcastList(
  req: Request,
  input: CreateBroadcastListRequest,
): Promise<BroadcastListResponse> {
  const account = await sendingAccount(req, input.accountId);
  if ((await BroadcastList.countDocuments({ accountId: account._id })) >= MAX_BROADCAST_LISTS) {
    throw new HttpError(409, "broadcast_list_limit_reached");
  }
  const found = await conversationsWith(account._id, input.customers ?? []);
  const conversationIds = [...new Set([...(input.conversationIds ?? []), ...found.conversationIds])];
  await assertMembers(account, conversationIds);
  const list = await BroadcastList.create({
    accountId: account._id,
    name: input.name,
    conversationIds,
    // A token's list is put down to whoever made the token.
    createdBy: req.user?._id ?? req.apiToken!.createdBy,
  });
  return { list: toDto(list, account.name), ...(input.customers ? { notFound: found.notFound } : {}) };
}

export async function updateBroadcastList(
  req: Request,
  id: string,
  input: UpdateBroadcastListRequest,
): Promise<BroadcastListDto> {
  const list = await loadBroadcastList(req, id);
  if (input.name !== undefined) list.name = input.name;
  if (input.conversationIds) await saveMembers(list, input.conversationIds);
  await list.save();
  return toDto(list, await accountName(list.accountId));
}

/** Who to add or take out: by conversation, by customer, or both. */
export interface MemberChange {
  conversationIds?: string[];
  customers?: ResolveCustomerRequest[];
}

/**
 * Adds people to a list; those already in it stay where they were. Customers named by phone, email
 * or ID document who have no conversation with the account come back in `notFound`.
 */
export async function addBroadcastMembers(
  req: Request,
  id: string,
  { conversationIds = [], customers }: MemberChange,
): Promise<BroadcastListResponse> {
  const list = await loadBroadcastList(req, id);
  const found = await conversationsWith(list.accountId, customers ?? []);
  const current = list.conversationIds.map(String);
  await saveMembers(list, [...new Set([...current, ...conversationIds, ...found.conversationIds])]);
  await list.save();
  return {
    list: toDto(list, await accountName(list.accountId)),
    ...(customers?.length ? { notFound: found.notFound } : {}),
  };
}

/** Takes people out of a list. Who was not in it is ignored. */
export async function removeBroadcastMembers(
  req: Request,
  id: string,
  { conversationIds = [], customers }: MemberChange,
): Promise<BroadcastListResponse> {
  const list = await loadBroadcastList(req, id);
  const found = await conversationsWith(list.accountId, customers ?? []);
  const gone = new Set([...conversationIds, ...found.conversationIds]);
  list.conversationIds = list.conversationIds.filter((c) => !gone.has(String(c)));
  await list.save();
  return { list: toDto(list, await accountName(list.accountId)) };
}

export async function deleteBroadcastList(req: Request, id: string): Promise<void> {
  const list = await loadBroadcastList(req, id);
  await list.deleteOne();
}

/** Where to upload a file for a message to the whole list. */
export async function presignBroadcastAttachment(
  req: Request,
  id: string,
  file: PresignBroadcastAttachmentRequest,
): Promise<PresignAttachmentResponse> {
  if (!matchesType(file)) throw new HttpError(400, "attachment_type_mismatch");
  if (!isWithinLimit(file.type, file.sizeBytes)) throw new HttpError(413, "attachment_too_large");
  const list = await loadBroadcastList(req, id);
  const s3Key = buildBroadcastAttachmentKey({
    accountId: String(list.accountId),
    listId: String(list._id),
    mimeType: file.mimeType,
  });
  return {
    uploadUrl: await presignUpload(s3Key, file.mimeType),
    s3Key,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  };
}

/** The list's files must be its own, of the type they say, uploaded and within the limits. */
async function assertBroadcastFiles(list: List, attachments: Attachment[]): Promise<void> {
  const prefix = broadcastKeyPrefix(String(list.accountId), String(list._id));
  for (const a of attachments) {
    const problem = findAttachmentProblemIn(a, prefix);
    if (problem) throw new HttpError(400, problem);
  }
  const sizes = await Promise.all(attachments.map((a) => getObjectSize(a.s3Key)));
  if (sizes.some((size) => size === null)) throw new HttpError(400, "attachment_not_uploaded");
  // The stored size, not the one the browser declared.
  if (attachments.some((a, i) => findAttachmentProblemIn({ ...a, sizeBytes: sizes[i]! }, prefix))) {
    throw new HttpError(400, "attachment_too_large");
  }
}

/**
 * Each member gets their own copy, in their conversation: its key tells who may read it. It keeps
 * the file's name, so a retry writes over the same copy instead of making another.
 */
function copiesFor(list: List, conversationId: string, attachments: Attachment[]): Attachment[] {
  const prefix = attachmentKeyPrefix(String(list.accountId), conversationId);
  return attachments.map((a) => ({ ...a, s3Key: prefix + a.s3Key.split("/").pop()! }));
}

/** Copies that no message ended up holding. */
async function dropUnsentCopies(copies: Attachment[]): Promise<void> {
  for (const { s3Key } of copies) {
    if (await Message.exists({ "attachments.s3Key": s3Key })) continue;
    await deleteObject(s3Key).catch((err: unknown) => logger.error({ err, s3Key }, "could not delete a broadcast copy"));
  }
}

/**
 * Writes the message to every member, in their own conversation, through the same path as any
 * other message: each one counts for the plan. Retrying with the same `clientId` never writes twice
 * to anyone. Once a limit is reached the rest are not tried.
 */
export async function sendBroadcast(
  req: Request,
  id: string,
  input: SendBroadcastRequest,
): Promise<SendBroadcastResponse> {
  const list = await loadBroadcastList(req, id);
  const found = await Conversation.find({
    _id: { $in: list.conversationIds },
    accountId: list.accountId,
  }).select("_id");
  const ids = found.map((c) => String(c._id));
  if (!ids.length) throw new HttpError(400, "broadcast_list_empty");
  const files = input.attachments ?? [];
  if (files.length) await assertBroadcastFiles(list, files);

  const send = async (conversationId: string) => {
    const copies = copiesFor(list, conversationId, files);
    try {
      await Promise.all(copies.map((copy, i) => copyObject(files[i]!.s3Key, copy.s3Key)));
      await sendMessage(req, {
        conversationId,
        text: input.text,
        attachments: copies.length ? copies : undefined,
        stickerId: input.stickerId,
        klipy: input.klipy,
        clientId: `${input.clientId}:${conversationId}`,
      });
    } catch (err) {
      await dropUnsentCopies(copies);
      throw err;
    }
  };

  // The first alone: a blocked account, a spent plan or a sticker it can't send answer like any send.
  // Someone who blocked the account or has not accepted its request is only left out.
  const failed: SendBroadcastResponse["failed"] = [];
  let next = 0;
  let sent = 0;
  while (!sent && next < ids.length) {
    const conversationId = ids[next++]!;
    try {
      await send(conversationId);
      sent = 1;
    } catch (err) {
      if (!(err instanceof HttpError && MEMBER_ERRORS.has(err.code))) throw err;
      failed.push({ conversationId, error: err.code });
    }
  }
  let stopped: string | undefined;

  async function worker() {
    while (next < ids.length) {
      const conversationId = ids[next++]!;
      if (stopped) {
        failed.push({ conversationId, error: stopped });
        continue;
      }
      try {
        await send(conversationId);
        sent++;
      } catch (err) {
        const error = err instanceof HttpError ? err.code : "send_failed";
        if (err instanceof HttpError && err.status === 429) stopped = error;
        failed.push({ conversationId, error });
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { sent, failed };
}
