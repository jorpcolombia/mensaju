import { Account, Conversation, Label, QuickReply, type LabelDoc, type QuickReplyDoc } from "@messages/db";
import { MAX_LABELS, MAX_QUICK_REPLIES, type Label as LabelDto, type QuickReply as QuickReplyDto } from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { getUserAccountAccess } from "./accessControl.js";
import { isStaff } from "../middleware/requester.js";
import { requireConversation, staffAccountIds } from "./conversationAccess.js";
import { emitWebhookEvent } from "./webhooks.js";
import { HttpError } from "./httpError.js";

// What an account's team keeps for its own work and the customer never sees: labels for its
// conversations and quick replies. Anyone who reads the account sees its labels, anyone who sends
// sees its quick replies, and whoever manages the account (or a key that edits its profile) changes them.

export function toLabelDto(doc: HydratedDocument<LabelDoc>): LabelDto {
  return { id: String(doc._id), accountId: String(doc.accountId), name: doc.name, color: doc.color };
}

export function toQuickReplyDto(doc: HydratedDocument<QuickReplyDoc>): QuickReplyDto {
  return { id: String(doc._id), accountId: String(doc.accountId), shortcut: doc.shortcut, text: doc.text };
}

/** The accounts whose labels or quick replies the requester sees, or only `accountId` among them. */
async function readableAccounts(req: Request, permission: "messages:read" | "messages:send", accountId?: string) {
  const ids = await staffAccountIds(req, permission);
  return accountId ? ids.filter((id) => id === accountId) : ids;
}

/** Throws unless the requester may change what the account keeps for its team. */
async function assertManages(req: Request, accountId: string): Promise<void> {
  if (req.apiToken) {
    if (String(req.apiToken.accountId) === accountId && req.apiToken.scopes.includes("profile:write")) return;
    throw new HttpError(403, "forbidden");
  }
  const account = Types.ObjectId.isValid(accountId) ? await Account.findById(accountId) : null;
  const access = account && req.user ? await getUserAccountAccess(req.user._id, account, account._id) : null;
  // Same answer for "no such account" and "not yours", so ids can't be probed.
  if (!access?.canManage) throw new HttpError(403, "forbidden");
}

function duplicate(err: unknown, code: string): never {
  if ((err as { code?: number }).code === 11000) throw new HttpError(409, code);
  throw err;
}

// ---- Labels ----

export async function listLabels(req: Request, accountId?: string): Promise<LabelDto[]> {
  const accounts = await readableAccounts(req, "messages:read", accountId);
  const labels = await Label.find({ accountId: { $in: accounts } }).sort({ name: 1 });
  return labels.map(toLabelDto);
}

export async function createLabel(req: Request, input: Pick<LabelDoc, "name" | "color"> & { accountId: string }) {
  await assertManages(req, input.accountId);
  if ((await Label.countDocuments({ accountId: input.accountId })) >= MAX_LABELS) {
    throw new HttpError(409, "too_many_labels");
  }
  return toLabelDto(await Label.create(input).catch((err) => duplicate(err, "label_name_taken")));
}

async function loadLabel(req: Request, id: string) {
  const label = Types.ObjectId.isValid(id) ? await Label.findById(id) : null;
  if (!label) throw new HttpError(404, "not_found");
  await assertManages(req, String(label.accountId));
  return label;
}

export async function updateLabel(req: Request, id: string, change: Partial<Pick<LabelDoc, "name" | "color">>) {
  const label = await loadLabel(req, id);
  Object.assign(label, change);
  await label.save().catch((err) => duplicate(err, "label_name_taken"));
  return toLabelDto(label);
}

/** Takes the label off every conversation too. */
export async function deleteLabel(req: Request, id: string): Promise<void> {
  const label = await loadLabel(req, id);
  await Conversation.updateMany({ labelIds: label._id }, { $pull: { labelIds: label._id } });
  await label.deleteOne();
}

/** Replaces the labels of a conversation, only with labels of its own account, and tells the account's server. */
export async function setConversationLabels(req: Request, conversationId: string, chosen: string[]) {
  const labelIds = [...new Set(chosen)];
  if (!isStaff(req)) throw new HttpError(403, "staff_only");
  const conversation = await requireConversation(req, conversationId, "messages:send");
  const found = await Label.find({ _id: { $in: labelIds }, accountId: conversation.accountId }).select("_id");
  if (found.length !== labelIds.length) throw new HttpError(400, "label_not_found");
  conversation.labelIds = labelIds.map((id) => new Types.ObjectId(id));
  await conversation.save();
  await emitWebhookEvent(conversation.accountId, "conversation.labeled", {
    conversationId: String(conversation._id),
    labelIds,
  });
  return conversation;
}

// ---- Quick replies ----

export async function listQuickReplies(req: Request, accountId?: string): Promise<QuickReplyDto[]> {
  const accounts = await readableAccounts(req, "messages:send", accountId);
  const replies = await QuickReply.find({ accountId: { $in: accounts } }).sort({ shortcut: 1 });
  return replies.map(toQuickReplyDto);
}

export async function createQuickReply(
  req: Request,
  input: Pick<QuickReplyDoc, "shortcut" | "text"> & { accountId: string },
): Promise<QuickReplyDto> {
  await assertManages(req, input.accountId);
  if ((await QuickReply.countDocuments({ accountId: input.accountId })) >= MAX_QUICK_REPLIES) {
    throw new HttpError(409, "too_many_quick_replies");
  }
  return toQuickReplyDto(await QuickReply.create(input).catch((err) => duplicate(err, "shortcut_taken")));
}

async function loadQuickReply(req: Request, id: string) {
  const reply = Types.ObjectId.isValid(id) ? await QuickReply.findById(id) : null;
  if (!reply) throw new HttpError(404, "not_found");
  await assertManages(req, String(reply.accountId));
  return reply;
}

export async function updateQuickReply(
  req: Request,
  id: string,
  change: Partial<Pick<QuickReplyDoc, "shortcut" | "text">>,
): Promise<QuickReplyDto> {
  const reply = await loadQuickReply(req, id);
  Object.assign(reply, change);
  await reply.save().catch((err) => duplicate(err, "shortcut_taken"));
  return toQuickReplyDto(reply);
}

export async function deleteQuickReply(req: Request, id: string): Promise<void> {
  const reply = await loadQuickReply(req, id);
  await reply.deleteOne();
}
