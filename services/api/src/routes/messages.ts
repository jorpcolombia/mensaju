import { Router, type Router as ExpressRouter } from "express";
import type { Request } from "express";
import type {
  Attachment,
  EditMessageRequest,
  Message as MessageDto,
  ForwardMessageRequest,
  ForwardMessageResponse,
  ListConversationMediaResponse,
  ListMessagesResponse,
  ListStarredMessagesResponse,
  MarkConversationReadResponse,
  MarkDeliveredRequest,
  MessageResponse,
  ReactToMessageRequest,
  ReactToMessageResponse,
  OpenViewOnceResponse,
  VotePollRequest,
  VotePollResponse,
  SearchMessagesResponse,
  SendMessageRequest,
  SendMessageResponse,
  TypingRequest,
} from "@messages/shared-types";
import { isStaff, resolveRequester } from "../middleware/requester.js";
import { loadAuthorizedConversation } from "../lib/conversationAccess.js";
import { notificationsChannelName, publish } from "../lib/ably.js";
import { presignDownload } from "../lib/s3.js";
import { resolveFileReferences, toApiMessage } from "../lib/files.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import {
  editMessageSchema,
  forwardMessageSchema,
  conversationMediaQuerySchema,
  listMessagesQuerySchema,
  markDeliveredSchema,
  reactToMessageSchema,
  votePollSchema,
  searchMessagesQuerySchema,
  sendMessageSchema,
  typingSchema,
  updateMessageStatusSchema,
} from "../lib/schemas.js";
import { openViewOnce } from "../lib/ephemeral.js";
import {
  deleteMessage,
  editMessage,
  forwardMessage,
  listConversationMedia,
  listMessages,
  listStarred,
  markConversationRead,
  markDelivered,
  reactToMessage,
  votePoll,
  searchMessages,
  sendMessage,
  setStarred,
  updateMessageStatus,
} from "../lib/messages.js";

export const messagesRouter: ExpressRouter = Router();

// This router is mounted at "/", so auth must be attached per route: a router-wide
// resolveRequester would run for every later router too (e.g. /admin, which uses a
// different Clerk app) and reject their tokens.

/** The apps download files with signed links, added to each attachment. */
async function withDownloadUrls(messages: MessageDto[]): Promise<MessageDto[]> {
  return Promise.all(
    messages.map(async (m) => ({
      ...m,
      attachments: await Promise.all(
        m.attachments.map(async (a) => ({ ...a, url: await presignDownload(a.s3Key, { fileName: a.fileName }) })),
      ),
    })),
  );
}

/** API tokens see files by their id and download them through this server; the apps get signed links. */
function shown(req: Request, message: MessageDto) {
  return req.apiToken ? toApiMessage(message) : message;
}

messagesRouter.get(
  "/conversations/:id/messages",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { messages, nextCursor } = await listMessages(
      req,
      req.params.id!,
      listMessagesQuerySchema.parse(req.query),
    );
    if (req.apiToken) return res.json({ messages: messages.map(toApiMessage), nextCursor });
    const body: ListMessagesResponse = { messages: await withDownloadUrls(messages), nextCursor };
    res.json(body);
  }),
);

/** Photos and videos, documents, or messages with links: what a conversation's info shows. */
messagesRouter.get(
  "/conversations/:id/media",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { messages, nextCursor } = await listConversationMedia(
      req,
      req.params.id!,
      conversationMediaQuerySchema.parse(req.query),
    );
    if (req.apiToken) return res.json({ messages: messages.map(toApiMessage), nextCursor });
    const body: ListConversationMediaResponse = { messages: await withDownloadUrls(messages), nextCursor };
    res.json(body);
  }),
);

/** The requester's own starred messages of a conversation. */
messagesRouter.get(
  "/conversations/:id/starred",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: ListStarredMessagesResponse = {
      messages: await withDownloadUrls(await listStarred(req, req.params.id!)),
    };
    res.json(body);
  }),
);

messagesRouter.put(
  "/messages/:id/star",
  resolveRequester,
  asyncHandler(async (req, res) => {
    await setStarred(req, req.params.id!, true);
    res.status(204).end();
  }),
);

messagesRouter.delete(
  "/messages/:id/star",
  resolveRequester,
  asyncHandler(async (req, res) => {
    await setStarred(req, req.params.id!, false);
    res.status(204).end();
  }),
);

messagesRouter.get(
  "/conversations/:id/messages/search",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { q } = searchMessagesQuerySchema.parse(req.query);
    const body: SearchMessagesResponse = { matches: await searchMessages(req, req.params.id!, q) };
    res.json(body);
  }),
);

messagesRouter.post(
  "/messages",
  resolveRequester,
  validateBody(sendMessageSchema),
  asyncHandler(async (req, res) => {
    const request = req.body as Omit<SendMessageRequest, "attachments"> & {
      attachments?: (Attachment | { fileId: string })[];
    };
    const attachments = await resolveFileReferences(req, request.conversationId, request.attachments);
    const { message, created } = await sendMessage(req, { ...request, attachments });
    const body: SendMessageResponse = { message };
    res.status(created ? 201 : 200).json({ message: shown(req, body.message) });
  }),
);

/** Marks one message delivered/read. Only the recipient (the other party) may do this, and status never goes backwards. */
messagesRouter.post(
  "/messages/:id/status",
  resolveRequester,
  validateBody(updateMessageStatusSchema),
  asyncHandler(async (req, res) => {
    const { status } = req.body as { status: "delivered" | "read" };
    res.json({ message: shown(req, await updateMessageStatus(req, req.params.id!, status)) });
  }),
);

messagesRouter.patch(
  "/messages/:id",
  resolveRequester,
  validateBody(editMessageSchema),
  asyncHandler(async (req, res) => {
    const { text } = req.body as EditMessageRequest;
    const body: MessageResponse = { message: await editMessage(req, req.params.id!, text) };
    res.json({ message: shown(req, body.message) });
  }),
);

/** Takes a message back for both sides. Its content is erased, quotes of it and files included. */
messagesRouter.delete(
  "/messages/:id",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: MessageResponse = { message: await deleteMessage(req, req.params.id!) };
    res.json({ message: shown(req, body.message) });
  }),
);

/** Copies a message into other conversations of the requester, marked as forwarded. */
messagesRouter.post(
  "/messages/:id/forward",
  resolveRequester,
  validateBody(forwardMessageSchema),
  asyncHandler(async (req, res) => {
    const { conversationIds, clientId } = req.body as ForwardMessageRequest;
    const body: ForwardMessageResponse = {
      messages: await forwardMessage(req, req.params.id!, conversationIds, clientId),
    };
    res.status(201).json({ messages: body.messages.map((m) => shown(req, m)) });
  }),
);

/** Opens a view-once photo or video, once, for its recipient. */
messagesRouter.post(
  "/messages/:id/open",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: OpenViewOnceResponse = await openViewOnce(req, req.params.id!);
    res.json(body);
  }),
);

/** Chooses, changes or takes back the requester's side's vote in a poll. */
messagesRouter.put(
  "/messages/:id/vote",
  resolveRequester,
  validateBody(votePollSchema),
  asyncHandler(async (req, res) => {
    const { optionIds } = req.body as VotePollRequest;
    const body: VotePollResponse = { poll: await votePoll(req, req.params.id!, optionIds) };
    res.json(body);
  }),
);

/** Adds, changes or takes back the requester's reaction. Each side has one per message. */
messagesRouter.put(
  "/messages/:id/reaction",
  resolveRequester,
  validateBody(reactToMessageSchema),
  asyncHandler(async (req, res) => {
    const { emoji } = req.body as ReactToMessageRequest;
    const body: ReactToMessageResponse = { reactions: await reactToMessage(req, req.params.id!, emoji) };
    res.json(body);
  }),
);

/**
 * Marks as delivered what the other party wrote in these conversations. Clients call it when an
 * inbox receives them, even if nobody opens the thread. Conversations out of reach are ignored.
 */
messagesRouter.post(
  "/conversations/delivered",
  resolveRequester,
  validateBody(markDeliveredSchema),
  asyncHandler(async (req, res) => {
    const { conversationIds } = req.body as MarkDeliveredRequest;
    await markDelivered(req, conversationIds);
    res.status(204).end();
  }),
);

messagesRouter.post(
  "/conversations/:id/read",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: MarkConversationReadResponse = { messageIds: await markConversationRead(req, req.params.id!) };
    res.json(body);
  }),
);

/** Shows the other side that the requester is writing. Nothing is stored. */
messagesRouter.post(
  "/conversations/:id/typing",
  resolveRequester,
  validateBody(typingSchema),
  asyncHandler(async (req, res) => {
    const { conversation, forbidden } = await loadAuthorizedConversation(req, req.params.id!, "messages:send");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });
    const { kind } = req.body as TypingRequest;
    await publish(notificationsChannelName(conversation, isStaff(req) ? "customer" : "agent"), "typing", {
      conversationId: String(conversation._id),
      kind,
    }).catch(() => {});
    res.status(204).end();
  }),
);
