import { Account, ConversationNote, User, type ConversationNoteDoc } from "@messages/db";
import {
  NOTES_PAGE_SIZE,
  type ConversationNote as NoteDto,
  type Language,
  type TeamMember,
} from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { isStaff } from "../middleware/requester.js";
import { listUserIdsWithReadAccess } from "./accessControl.js";
import { publish, teamChannelName } from "./ably.js";
import { requireConversation } from "./conversationAccess.js";
import { HttpError } from "./httpError.js";
import { pushToUsers } from "./push.js";
import { emitWebhookEvent } from "./webhooks.js";

// Internal notes: what an account's team writes in a conversation for itself. The customer never
// sees them: they live apart from messages, go out on a channel only staff tokens reach, and every
// route here refuses customers. Whoever reads the conversation reads and writes its notes.

async function staffConversation(req: Request, conversationId: string) {
  if (!isStaff(req)) throw new HttpError(403, "staff_only");
  return requireConversation(req, conversationId, "messages:read");
}

/** The users who read the account's conversations: those a note may mention. */
async function teamOf(accountId: Types.ObjectId): Promise<TeamMember[]> {
  const account = await Account.findById(accountId);
  if (!account) return [];
  const users = await User.find({ _id: { $in: await listUserIdsWithReadAccess(account) } })
    .select("displayName imageUrl")
    .sort({ displayName: 1 });
  return users.map((u) => ({ id: String(u._id), name: u.displayName, imageUrl: u.imageUrl }));
}

export async function listTeam(req: Request, conversationId: string): Promise<TeamMember[]> {
  const conversation = await staffConversation(req, conversationId);
  return teamOf(conversation.accountId);
}

async function toNoteDtos(docs: HydratedDocument<ConversationNoteDoc>[]): Promise<NoteDto[]> {
  const ids = [...new Set(docs.flatMap((d) => d.mentions.map(String)))];
  const users = new Map(
    (await User.find({ _id: { $in: ids } }).select("displayName imageUrl")).map((u) => [
      String(u._id),
      { id: String(u._id), name: u.displayName, imageUrl: u.imageUrl },
    ]),
  );
  return docs.map((d) => ({
    id: String(d._id),
    conversationId: String(d.conversationId),
    author: { type: d.author.type, id: String(d.author.id), name: d.author.name },
    text: d.text,
    mentions: d.mentions.map((m) => users.get(String(m)) ?? { id: String(m), name: "" }),
    createdAt: d.createdAt.toISOString(),
  }));
}

/** A conversation's notes, newest page first, oldest first within it. */
export async function listNotes(req: Request, conversationId: string, before?: string) {
  const conversation = await staffConversation(req, conversationId);
  const filter: Record<string, unknown> = { conversationId: conversation._id };
  if (before && Types.ObjectId.isValid(before)) filter._id = { $lt: new Types.ObjectId(before) };
  const docs = await ConversationNote.find(filter).sort({ _id: -1 }).limit(NOTES_PAGE_SIZE + 1);
  const more = docs.length > NOTES_PAGE_SIZE;
  const page = docs.slice(0, NOTES_PAGE_SIZE).reverse();
  return { notes: await toNoteDtos(page), nextCursor: more ? String(page[0]!._id) : undefined };
}

const MENTIONED: Record<Language, (name: string) => string> = {
  es: (name) => `${name} te mencionó en una nota`,
  en: (name) => `${name} mentioned you in a note`,
  pt: (name) => `${name} mencionou você em uma nota`,
};

/** Leaves a note, and notifies the members it mentions (never its own author). */
export async function createNote(req: Request, conversationId: string, input: { text: string; mentions?: string[] }) {
  const conversation = await staffConversation(req, conversationId);
  const mentions = [...new Set(input.mentions ?? [])];
  if (mentions.length) {
    const team = new Set((await teamOf(conversation.accountId)).map((m) => m.id));
    if (mentions.some((id) => !team.has(id))) throw new HttpError(400, "not_in_team");
  }
  const author = req.user
    ? { type: "user" as const, id: req.user._id, name: req.user.displayName }
    : { type: "token" as const, id: req.apiToken!._id, name: req.apiToken!.name };
  const doc = await ConversationNote.create({
    accountId: conversation.accountId,
    conversationId: conversation._id,
    author,
    text: input.text,
    mentions,
  });
  const [note] = await toNoteDtos([doc]);
  const id = String(conversation._id);
  const notify = mentions.filter((m) => m !== String(author.id));
  await Promise.allSettled([
    publish(teamChannelName(id), "note.created", note),
    emitWebhookEvent(conversation.accountId, "note.created", note),
    notify.length
      ? pushToUsers(notify, `note-${doc._id}`, {
          conversationId: id,
          url: `/conversations/${id}`,
          title: (language) => MENTIONED[language](author.name),
          body: () => input.text.slice(0, 200),
        })
      : undefined,
  ]);
  return note!;
}

/** Its author removes a note. */
export async function deleteNote(req: Request, noteId: string): Promise<void> {
  const note = Types.ObjectId.isValid(noteId) ? await ConversationNote.findById(noteId) : null;
  if (!note) throw new HttpError(404, "not_found");
  await staffConversation(req, String(note.conversationId));
  const me = req.user?._id ?? req.apiToken?._id;
  if (String(note.author.id) !== String(me)) throw new HttpError(403, "not_your_note");
  await note.deleteOne();
  await publish(teamChannelName(String(note.conversationId)), "note.deleted", { noteId }).catch(() => {});
}
