import { ConversationPreference, type ConversationPreferenceDoc } from "@messages/db";
import type { Request } from "express";
import type { Types } from "mongoose";
import { favoriteOwner } from "./stickers.js";

export type Preference = Pick<
  ConversationPreferenceDoc,
  "conversationId" | "pinnedAt" | "archived" | "muted" | "markedUnread" | "unreadFrom" | "unreadFromMessageId"
>;

/** The requester's own preferences, most recently pinned first. API tokens have none. */
export async function listPreferences(req: Request, conversationIds?: Types.ObjectId[]): Promise<Preference[]> {
  const owner = favoriteOwner(req);
  if (!owner) return [];
  return ConversationPreference.find({
    ...owner,
    ...(conversationIds ? { conversationId: { $in: conversationIds } } : {}),
  })
    .sort({ pinnedAt: -1 })
    .lean();
}
