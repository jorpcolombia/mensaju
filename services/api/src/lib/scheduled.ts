import { Account, ApiToken, ScheduledMessage, User, type ScheduledMessageDoc } from "@messages/db";
import {
  MAX_SCHEDULE_AHEAD_MS,
  MAX_SCHEDULED_PER_CONVERSATION,
  MIN_SCHEDULE_AHEAD_MS,
  type ScheduledMessage as ScheduledMessageDto,
} from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { isStaff } from "../middleware/requester.js";
import { assertTeamMayWrite } from "./messageRequests.js";
import { requireConversation } from "./conversationAccess.js";
import { HttpError } from "./httpError.js";
import { enqueue } from "./jobs.js";
import { sendMessage } from "./messages.js";

// Messages the team leaves to go out later. Each waits as a delayed job; when it comes, the one who
// wrote it must still be allowed to send there, and the plan's limits apply as for any send.

export function toScheduledDto(doc: HydratedDocument<ScheduledMessageDoc>): ScheduledMessageDto {
  return {
    id: String(doc._id),
    conversationId: String(doc.conversationId),
    text: doc.text,
    sendAt: doc.sendAt.toISOString(),
    status: doc.status,
    error: doc.error,
    messageId: doc.messageId && String(doc.messageId),
    createdAt: doc.createdAt.toISOString(),
  };
}

/** A job may come a little early; one that comes much earlier waits again. */
const EARLY_MS = 5000;

/**
 * `again` is for a job that came early and waits once more: BullMQ ignores a job whose id is still
 * taken, as the running one's is, so that one gets an id of its own.
 */
const queueSend = (doc: HydratedDocument<ScheduledMessageDoc>, again = false) =>
  enqueue({
    name: "scheduledSend",
    data: { scheduledId: String(doc._id) },
    id: `scheduled-${doc._id}-${doc.sendAt.getTime()}${again ? `-${Date.now()}` : ""}`,
    delay: Math.max(1, doc.sendAt.getTime() - Date.now()),
  });

export async function scheduleMessage(
  req: Request,
  conversationId: string,
  { text, sendAt }: { text: string; sendAt: Date },
): Promise<ScheduledMessageDto> {
  if (!isStaff(req)) throw new HttpError(403, "staff_only");
  const conversation = await requireConversation(req, conversationId, "messages:send");
  await assertTeamMayWrite(conversation);
  const ahead = sendAt.getTime() - Date.now();
  if (ahead < MIN_SCHEDULE_AHEAD_MS || ahead > MAX_SCHEDULE_AHEAD_MS) throw new HttpError(400, "invalid_send_at");
  const waiting = await ScheduledMessage.countDocuments({ conversationId: conversation._id, status: "pending" });
  if (waiting >= MAX_SCHEDULED_PER_CONVERSATION) throw new HttpError(409, "too_many_scheduled");

  const doc = await ScheduledMessage.create({
    accountId: conversation.accountId,
    conversationId: conversation._id,
    createdBy: req.apiToken ? { type: "token", id: req.apiToken._id } : { type: "user", id: req.user!._id },
    text,
    sendAt,
  });
  await queueSend(doc);
  return toScheduledDto(doc);
}

/** What waits to go out in a conversation, soonest first, and the last ones that could not. */
export async function listScheduled(req: Request, conversationId: string): Promise<ScheduledMessageDto[]> {
  if (!isStaff(req)) throw new HttpError(403, "staff_only");
  const conversation = await requireConversation(req, conversationId, "messages:read");
  const docs = await ScheduledMessage.find({
    conversationId: conversation._id,
    $or: [{ status: "pending" }, { status: "failed", updatedAt: { $gte: new Date(Date.now() - 7 * 86400000) } }],
  }).sort({ sendAt: 1 });
  return docs.map(toScheduledDto);
}

export async function cancelScheduled(req: Request, id: string): Promise<ScheduledMessageDto> {
  if (!isStaff(req)) throw new HttpError(403, "staff_only");
  const doc = Types.ObjectId.isValid(id) ? await ScheduledMessage.findById(id) : null;
  if (!doc) throw new HttpError(404, "not_found");
  await requireConversation(req, String(doc.conversationId), "messages:send");
  if (doc.status !== "pending" && doc.status !== "failed") throw new HttpError(409, "already_sent");
  doc.status = "canceled";
  await doc.save();
  return toScheduledDto(doc);
}

/** Who wrote it, as a requester, or null when they can no longer send for the account. */
async function requesterOf(doc: HydratedDocument<ScheduledMessageDoc>): Promise<Request | null> {
  if (doc.createdBy.type === "user") {
    const user = await User.findById(doc.createdBy.id);
    return user ? ({ user } as Request) : null;
  }
  const apiToken = await ApiToken.findById(doc.createdBy.id);
  if (!apiToken || apiToken.revokedAt || (apiToken.expiresAt && apiToken.expiresAt.getTime() <= Date.now())) {
    return null;
  }
  if (!apiToken.scopes.includes("messages:send")) return null;
  const apiAccount = await Account.findById(apiToken.accountId);
  return apiAccount ? ({ apiToken, apiAccount } as Request) : null;
}

/** Sends a scheduled message whose time came. Problems of the send are kept on it, not retried. */
export async function sendScheduled(scheduledId: string): Promise<void> {
  const doc = await ScheduledMessage.findById(scheduledId);
  if (!doc || doc.status !== "pending") return;
  if (doc.sendAt.getTime() - Date.now() > EARLY_MS) return void (await queueSend(doc, true));

  const req = await requesterOf(doc);
  try {
    if (!req) throw new HttpError(403, "forbidden");
    const { message } = await sendMessage(req, {
      conversationId: String(doc.conversationId),
      text: doc.text,
      clientId: `scheduled-${doc._id}`,
    });
    doc.status = "sent";
    doc.messageId = new Types.ObjectId(message.id);
    doc.error = undefined;
  } catch (err) {
    if (!(err instanceof HttpError)) throw err;
    doc.status = "failed";
    doc.error = err.code;
  }
  await doc.save();
}
