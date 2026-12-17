import { LinkVisit, type ConversationDoc, type LinkVisitDoc } from "@messages/db";
import type {
  LinkVisit as LinkVisitDto,
  LinkVisitInput,
  ListLinkVisitsResponse,
  Utm,
  UtmField,
} from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import type { z } from "zod";
import { isStaff } from "../middleware/requester.js";
import { requireConversation, staffAccountIds } from "./conversationAccess.js";
import { HttpError } from "./httpError.js";
import type { listLinkVisitsQuerySchema } from "./schemas.js";
import { emitWebhookEvent } from "./webhooks.js";

// Link visits: a customer opening the conversation from the account's public link, with the
// message it left written and the campaign's UTMs. The account's team and its API read them;
// the customer gets them in their data export, and they go when the conversation does.

/** Opening the same link again this soon (a reload, a second tap) is the same visit. */
const SAME_VISIT_MS = 30 * 60 * 1000;

const UTM_FIELDS: UtmField[] = ["source", "medium", "campaign", "term", "content"];

function cleanUtm(utm: Utm | undefined): Utm | undefined {
  const clean: Utm = {};
  for (const field of UTM_FIELDS) if (utm?.[field]) clean[field] = utm[field];
  return Object.keys(clean).length ? clean : undefined;
}

export function toLinkVisitDto(doc: HydratedDocument<LinkVisitDoc>): LinkVisitDto {
  return {
    id: String(doc._id),
    accountId: String(doc.accountId),
    conversationId: String(doc.conversationId),
    customerId: String(doc.customerId),
    link: doc.link,
    text: doc.text,
    utm: cleanUtm(doc.utm),
    createdAt: doc.createdAt.toISOString(),
  };
}

/** Keeps the visit and tells the account's server, unless it repeats the last one. */
export async function recordLinkVisit(
  conversation: HydratedDocument<ConversationDoc>,
  input: LinkVisitInput,
): Promise<void> {
  const visit = { link: input.link, text: input.text, utm: cleanUtm(input.utm) };
  const last = await LinkVisit.findOne({
    conversationId: conversation._id,
    createdAt: { $gt: new Date(Date.now() - SAME_VISIT_MS) },
  }).sort({ _id: -1 });
  if (
    last &&
    last.link === visit.link &&
    last.text === visit.text &&
    JSON.stringify(cleanUtm(last.utm) ?? {}) === JSON.stringify(visit.utm ?? {})
  ) {
    return;
  }
  const doc = await LinkVisit.create({
    accountId: conversation.accountId,
    conversationId: conversation._id,
    customerId: conversation.customerId,
    ...visit,
  });
  await emitWebhookEvent(conversation.accountId, "link.visited", toLinkVisitDto(doc));
}

/** The visits of the accounts the requester reads, newest first. Staff and tokens only. */
export async function listLinkVisits(
  req: Request,
  query: z.infer<typeof listLinkVisitsQuerySchema>,
): Promise<ListLinkVisitsResponse> {
  if (!isStaff(req)) throw new HttpError(403, "staff_only");
  const filter: Record<string, unknown> = {};
  if (query.conversationId) {
    const conversation = await requireConversation(req, query.conversationId, "messages:read");
    filter.conversationId = conversation._id;
    if (query.accountId && String(conversation.accountId) !== query.accountId) {
      return { visits: [] };
    }
  } else {
    const readable = await staffAccountIds(req, "messages:read");
    const accounts = query.accountId ? readable.filter((id) => id === query.accountId) : readable;
    filter.accountId = { $in: accounts.map((id) => new Types.ObjectId(id)) };
  }
  for (const field of UTM_FIELDS) {
    const value = query[`utm_${field}`];
    if (value) filter[`utm.${field}`] = value;
  }
  if (query.since || query.until) {
    filter.createdAt = {
      ...(query.since ? { $gte: query.since } : {}),
      ...(query.until ? { $lt: query.until } : {}),
    };
  }
  if (query.before) filter._id = { $lt: new Types.ObjectId(query.before) };

  const docs = await LinkVisit.find(filter).sort({ _id: -1 }).limit(query.limit);
  return {
    visits: docs.map(toLinkVisitDto),
    nextCursor: docs.length === query.limit ? String(docs.at(-1)!._id) : undefined,
  };
}
