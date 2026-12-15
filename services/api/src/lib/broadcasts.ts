import { Account, BroadcastList, Conversation, type BroadcastListDoc } from "@messages/db";
import { MAX_BROADCAST_LISTS } from "@messages/shared-types";
import type {
  BroadcastList as BroadcastListDto,
  CreateBroadcastListRequest,
  GetBroadcastListResponse,
  SendBroadcastRequest,
  SendBroadcastResponse,
  UpdateBroadcastListRequest,
} from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { staffAccountIds, staffHasPermission } from "./conversationAccess.js";
import { presentConversations } from "./conversations.js";
import { HttpError } from "./httpError.js";
import { sendMessage } from "./messages.js";

// Broadcast lists: one account writes the same message to up to 100 of its customers, each in
// their own conversation, so nobody in the list sees the others. Only staff with
// `messages:send` on the account may see, change or use its lists.

type List = HydratedDocument<BroadcastListDoc>;

/** Answers that concern one member, not the whole list. */
const MEMBER_ERRORS = new Set(["blocked_by_customer", "request_pending"]);

/** Sends at the same time; enough to reach 100 people in a few seconds without crowding the database. */
const CONCURRENCY = 5;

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

/** Every member must be a conversation of the list's own account. */
async function assertMembers(accountId: Types.ObjectId, conversationIds: string[]): Promise<void> {
  if (!conversationIds.length) return;
  const found = await Conversation.countDocuments({ _id: { $in: conversationIds }, accountId });
  if (found !== conversationIds.length) throw new HttpError(400, "invalid_members");
}

export async function listBroadcastLists(
  req: Request,
  accountId?: string,
): Promise<BroadcastListDto[]> {
  let ids = await staffAccountIds(req, "messages:send");
  if (accountId) ids = ids.filter((id) => id === accountId);
  const [lists, accounts] = await Promise.all([
    BroadcastList.find({ accountId: { $in: ids } }).sort({ name: 1 }),
    Account.find({ _id: { $in: ids } }).select("name"),
  ]);
  const names = new Map(accounts.map((a) => [String(a._id), a.name]));
  return lists.map((l) => toDto(l, names.get(String(l.accountId))));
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
  return {
    list: toDto(list, await accountName(list.accountId)),
    members: await presentConversations(conversations, true, []),
  };
}

export async function createBroadcastList(
  req: Request,
  input: CreateBroadcastListRequest,
): Promise<BroadcastListDto> {
  const account = Types.ObjectId.isValid(input.accountId)
    ? await Account.findById(input.accountId)
    : null;
  // Same answer for "no such account" and "not yours".
  if (!account || !(await staffHasPermission(req, account, "messages:send"))) {
    throw new HttpError(403, "forbidden");
  }
  if ((await BroadcastList.countDocuments({ accountId: account._id })) >= MAX_BROADCAST_LISTS) {
    throw new HttpError(409, "broadcast_list_limit_reached");
  }
  await assertMembers(account._id, input.conversationIds);
  const list = await BroadcastList.create({
    accountId: account._id,
    name: input.name,
    conversationIds: input.conversationIds,
    createdBy: req.user!._id,
  });
  return toDto(list, account.name);
}

export async function updateBroadcastList(
  req: Request,
  id: string,
  input: UpdateBroadcastListRequest,
): Promise<BroadcastListDto> {
  const list = await loadBroadcastList(req, id);
  if (input.name !== undefined) list.name = input.name;
  if (input.conversationIds) {
    await assertMembers(list.accountId, input.conversationIds);
    list.conversationIds = input.conversationIds.map((c) => new Types.ObjectId(c));
  }
  await list.save();
  return toDto(list, await accountName(list.accountId));
}

export async function deleteBroadcastList(req: Request, id: string): Promise<void> {
  const list = await loadBroadcastList(req, id);
  await list.deleteOne();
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

  const send = (conversationId: string) =>
    sendMessage(req, {
      conversationId,
      text: input.text,
      stickerId: input.stickerId,
      clientId: `${input.clientId}:${conversationId}`,
    });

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
