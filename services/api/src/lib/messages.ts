import { Account, Conversation, ConversationPreference, Customer, Message, StarredMessage } from "@messages/db";
import type { AccountDoc, AttachmentDoc, ConversationDoc, MessageDoc } from "@messages/db";
import { DELETE_WINDOW_MS, EDIT_WINDOW_MS, messagePreview } from "@messages/shared-types";
import type {
  ConversationMediaKind,
  Message as MessageDto,
  MessageMatch,
  MessagePoll,
  SendMessageRequest,
} from "@messages/shared-types";
import type { Request } from "express";
import { Types, type HydratedDocument } from "mongoose";
import { isStaff } from "../middleware/requester.js";
import { conversationChannelName, publish } from "./ably.js";
import { getApprovalStatus, isBlockedStatus } from "./accessControl.js";
import { findAttachmentProblem } from "./attachmentLimits.js";
import {
  loadAuthorizedConversation,
  requireConversation,
  staffAccountIds,
  staffHasPermission,
} from "./conversationAccess.js";
import { searchPattern, snippet } from "./conversationSearch.js";
import { assertExternalIdFree } from "./conversations.js";
import { toMessageDto, toReactionsDto } from "./dto.js";
import { HttpError } from "./httpError.js";
import { findCustomerByIdentifier, normalizeIdentifier, resolveOrCreateCustomer } from "./identity.js";
import { enqueue } from "./jobs.js";
import { announceRead, announceStatus, saveChangedMessage, storeMessage } from "./messageDelivery.js";
import {
  announceAccepted,
  assertCustomerMayWrite,
  assertTeamMayWrite,
  markAccepted,
  reserveRequest,
} from "./messageRequests.js";
import { reserveSend, type Reservation } from "./plans.js";
import { accountLanguage } from "./language.js";
import { buildAttachmentKey, copyObject, deleteObject, getObjectSize } from "./s3.js";
import { klipySticker } from "./klipy.js";
import { favoriteOwner, findSendableSticker } from "./stickers.js";
import { emitWebhookEvent } from "./webhooks.js";

// What the requester (staff, API token or customer) does with messages, whether it arrives
// through the REST routes or the MCP server. Anything not allowed throws an HttpError.

/** A jump to an old message brings this many more before it, and never more than the maximum. */
const CONTEXT_MESSAGES = 20;
const MAX_JUMP_MESSAGES = 2000;
const MAX_SEARCH_MATCHES = 100;

export function senderOf(req: Request): Pick<MessageDoc, "senderType" | "senderId" | "viaApiToken"> {
  return {
    senderType: isStaff(req) ? "agent" : "customer",
    senderId: req.user?._id ?? req.apiToken?._id ?? new Types.ObjectId(req.customerId),
    viaApiToken: Boolean(req.apiToken),
  };
}

/** A page of a conversation, oldest first. `until` brings everything back to that message. */
export async function listMessages(
  req: Request,
  conversationId: string,
  { limit: pageSize, before, until }: { limit: number; before?: string; until?: string },
): Promise<{ messages: MessageDto[]; nextCursor?: string }> {
  const conversation = await requireConversation(req, conversationId, "messages:read");
  const filter: Record<string, unknown> = { conversationId: conversation._id };
  if (before) filter._id = { $lt: before };
  let limit = pageSize;
  if (before && until) {
    const between = await Message.countDocuments({
      conversationId: conversation._id,
      _id: { $gte: until, $lt: before },
    });
    limit = Math.min(Math.max(pageSize, between + CONTEXT_MESSAGES), MAX_JUMP_MESSAGES);
  }

  // Newest page first from the DB, returned oldest-first for display.
  const page = await Message.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1);
  const hasMore = page.length > limit;
  const messages = page.slice(0, limit).reverse();

  return {
    messages: messages.map((m) => toMessageDto(m, { revealReceipt: !isStaff(req) })),
    nextCursor: hasMore && messages[0] ? String(messages[0]._id) : undefined,
  };
}

/** Finds text in one conversation, newest first. */
export async function searchMessages(req: Request, conversationId: string, q: string): Promise<MessageMatch[]> {
  const conversation = await requireConversation(req, conversationId, "messages:read");
  const pattern = searchPattern(q);
  const found = await Message.find({
    conversationId: conversation._id,
    text: { $regex: pattern, $options: "i" },
  })
    .sort({ _id: -1 })
    .limit(MAX_SEARCH_MATCHES)
    .select("senderType text createdAt");
  return found.map((m) => ({
    id: String(m._id),
    senderType: m.senderType,
    text: snippet(m.text!, pattern),
    createdAt: m.createdAt.toISOString(),
  }));
}

/** What other actions that end in a send (a forward) add to it, and what it may skip. */
export interface SendExtras {
  /** Marks the copy as forwarded. */
  forwarded?: boolean;
  /** The sticker as it was in the forwarded message, which needs not be sendable here. */
  sticker?: MessageDoc["sticker"];
  /** Already reserved for the plan by the caller; given back here if nothing is sent. */
  reservation?: Reservation;
}

/** `created` is false when a previous try with the same `clientId` had already stored the message. */
export async function sendMessage(
  req: Request,
  input: SendMessageRequest,
  extras: SendExtras = {},
): Promise<{ message: MessageDto; created: boolean }> {
  const {
    conversationId,
    accountId,
    customer,
    attachments,
    stickerId,
    klipy,
    location,
    contact,
    interactive,
    interactiveReply,
    poll,
    viewOnce,
    clientId,
  } = input;
  let { text, replyToId } = input;
  const staff = isStaff(req);
  // Buttons and lists are the team's; tapping one is the customer's.
  if (interactive && !staff) throw new HttpError(403, "staff_only");
  if (interactiveReply && staff) throw new HttpError(403, "customers_only");
  const { senderId } = senderOf(req);
  /** The message a previous try already stored, when the sender never heard back. */
  const findEarlierTry = async () => (clientId ? Message.findOne({ senderId, clientId }) : null);

  let conversation: HydratedDocument<ConversationDoc> | null = null;
  let account: HydratedDocument<AccountDoc> | null = null;
  let conversationCreated = false;
  let outreach: NonNullable<SendMessageRequest["customer"]> | null = null;

  if (conversationId) {
    const result = await loadAuthorizedConversation(req, conversationId, "messages:send");
    if (result.forbidden) throw new HttpError(403, "forbidden");
    conversation = result.conversation;
    if (!conversation) throw new HttpError(404, "not_found");
    account = await Account.findById(conversation.accountId);
  } else if (customer && staff) {
    // A staff user names the account to send from; an API token is already bound to one.
    const targetId = req.apiToken ? String(req.apiToken.accountId) : accountId;
    if (!targetId) throw new HttpError(400, "accountId_required");
    if (req.apiToken && accountId && accountId !== targetId) {
      throw new HttpError(403, "forbidden");
    }
    account = await Account.findById(targetId);
    // Same answer for "no such account" and "not yours", so ids can't be probed.
    if (!account || !(await staffHasPermission(req, account, "messages:send"))) {
      throw new HttpError(403, "forbidden");
    }
    outreach = customer;
    if (customer.externalId) {
      // Taken by someone else's conversation: nothing is sent.
      const known = await findCustomerByIdentifier(customer.type, customer.value);
      const own = known ? await Conversation.findOne({ accountId: account._id, customerId: known._id }).select("_id") : null;
      await assertExternalIdFree(account._id, customer.externalId, own?._id);
    }
  } else if (accountId && req.customerId) {
    account = await Account.findById(accountId);
    if (!account) throw new HttpError(404, "account_not_found");
    conversation = await Conversation.findOne({ accountId: account._id, customerId: req.customerId });
  } else {
    throw new HttpError(400, "conversationId_or_accountId_required");
  }
  if (!account) throw new HttpError(404, "account_not_found");

  const earlier = await findEarlierTry();
  if (earlier) {
    await extras.reservation?.release();
    return { message: toMessageDto(earlier), created: false };
  }

  // A customer who blocked the account, or a request they have not accepted yet, stop the team.
  const known = outreach ? await findCustomerByIdentifier(outreach.type, outreach.value) : null;
  if (known && account) conversation = await Conversation.findOne({ accountId: account._id, customerId: known._id });
  if (conversation) {
    if (staff) await assertTeamMayWrite(conversation);
    else assertCustomerMayWrite(conversation);
  }

  // Approval checks run before anything is created, so a blocked/limited sender leaves no trace.
  // Customers replying inside an existing thread are never blocked by the account's status.
  const approvalStatus = await getApprovalStatus(account);
  if ((staff || !conversationId) && isBlockedStatus(approvalStatus)) {
    throw new HttpError(403, "account_blocked");
  }
  const accountIdStr = String(account._id);

  if (viewOnce && !["image", "video"].includes(attachments?.[0]?.type ?? "")) {
    throw new HttpError(400, "view_once_needs_one_photo_or_video");
  }

  // Attachment keys are scoped to a conversation, so they can only be sent
  // into an existing thread (new threads start with text).
  if (attachments?.length) {
    if (!conversation) throw new HttpError(400, "attachments_require_conversation");
    const convId = String(conversation._id);
    for (const a of attachments) {
      const problem = findAttachmentProblem(a, accountIdStr, convId);
      if (problem) throw new HttpError(400, problem);
    }
    const sizes = await Promise.all(attachments.map((a) => getObjectSize(a.s3Key)));
    if (sizes.some((size) => size === null)) {
      throw new HttpError(400, "attachment_not_uploaded");
    }
    // Trust the stored object size, not the client-declared one.
    for (const [i, a] of attachments.entries()) {
      if (findAttachmentProblem({ ...a, sizeBytes: sizes[i]! }, accountIdStr, convId)) {
        throw new HttpError(400, "attachment_too_large");
      }
    }
  }

  let tapped: { messageId: Types.ObjectId; optionId: string } | undefined;
  if (interactiveReply) {
    const offered = conversation
      ? await Message.findOne({ _id: interactiveReply.messageId, conversationId: conversation._id, deletedAt: null })
      : null;
    const option = offered?.interactive?.options.find((o) => o.id === interactiveReply.optionId);
    if (!offered || !option) throw new HttpError(400, "option_not_found");
    text = option.title;
    replyToId = String(offered._id);
    tapped = { messageId: offered._id, optionId: option.id };
  }

  const found = stickerId ? await findSendableSticker(stickerId, account, favoriteOwner(req)) : null;
  if (stickerId && !found) throw new HttpError(400, "sticker_not_available");
  const sticker =
    extras.sticker ??
    (klipy
      ? klipySticker(klipy)
      : found
        ? { stickerId: found.id, label: found.label, animated: found.animated }
        : undefined);

  const answered =
    replyToId && conversation
      ? await Message.findOne({ _id: replyToId, conversationId: conversation._id, deletedAt: null })
      : null;
  if (replyToId && !answered) throw new HttpError(400, "reply_not_found");

  let reservation: Reservation | undefined = extras.reservation;
  if (staff && !reservation) {
    const customerId = conversation?.customerId ?? known?._id;
    reservation = await reserveSend(account, approvalStatus === "pending", customerId ? String(customerId) : undefined);
  }

  let releaseRequest: (() => Promise<void>) | undefined;
  try {
    let customerRegistered = true;
    if (!conversation) {
      let customerId: string;
      if (outreach) {
        const target = await resolveOrCreateCustomer(outreach.type, outreach.value);
        customerId = String(target._id);
        await reservation?.addContact(customerId);
        customerRegistered = Boolean(target.lastLoginAt);
      } else {
        customerId = req.customerId!;
      }
      const existing = await Conversation.findOne({ accountId: account._id, customerId });
      if (existing && staff) await assertTeamMayWrite(existing);
      // A team that writes first leaves a request, which the person accepts by writing back.
      const requestedAt = staff ? new Date() : undefined;
      if (!existing && staff) releaseRequest = await reserveRequest(customerId, accountIdStr);
      conversation =
        existing ??
        (await Conversation.create({ accountId: account._id, customerId, requestedAt }).catch(async (err) => {
          // Lost a race with a concurrent create: the unique index guarantees one thread per pair.
          if ((err as { code?: number }).code === 11000) {
            return Conversation.findOne({ accountId: account!._id, customerId });
          }
          throw err;
        }));
      conversationCreated = !existing;
      if (!conversation) throw new Error("conversation_create_failed");
    }

    if (outreach?.name) conversation.customerName = outreach.name;
    if (outreach?.externalId) conversation.externalId = outreach.externalId;
    // The team wrote to this number, so it may see it when the customer has no name.
    if (outreach?.type === "phone") conversation.customerPhone = normalizeIdentifier("phone", outreach.value);
    // Writing back is how a person accepts what a team wrote first.
    const accepted = !staff && markAccepted(conversation);
    const message = await storeMessage(
      conversation,
      {
        ...senderOf(req),
        text,
        attachments: attachments ?? [],
        sticker,
        location,
        contact,
        interactive: interactive && {
          type: interactive.type,
          options: interactive.options.map((o, i) => ({
            id: o.id ?? String(i + 1),
            title: o.title,
            description: o.description,
          })),
          button: interactive.type === "list" ? interactive.button : undefined,
        },
        interactiveReply: tapped,
        viewOnce: viewOnce || undefined,
        forwarded: extras.forwarded || undefined,
        poll: poll && {
          question: poll.question,
          options: poll.options.map((option, i) => ({ id: String(i + 1), text: option })),
          multiple: poll.multiple ?? false,
          votes: {},
        },
        replyTo: answered
          ? {
              messageId: answered._id,
              senderType: answered.senderType,
              preview: messagePreview(answered),
            }
          : undefined,
        clientId,
      },
      { conversationCreated },
    );
    if (accepted) await announceAccepted(conversation);

    if (outreach && conversationCreated && !customerRegistered) {
      await enqueue({
        name: "customerOutreach",
        data: {
          type: outreach.type,
          value: outreach.value,
          senderName: account.name,
          // They have not been here, so there is no better guess than who writes to them.
          language: (await accountLanguage(account)) ?? req.user?.language,
        },
        id: `outreach-${conversation._id}`,
      });
    }

    return { message: toMessageDto(message), created: true };
  } catch (err) {
    await reservation?.release();
    await releaseRequest?.();
    // Two tries of the same message at once: the other one stored it.
    const stored = (err as { code?: number }).code === 11000 ? await findEarlierTry() : null;
    if (stored) return { message: toMessageDto(stored), created: false };
    throw err;
  }
}

/**
 * A message in a conversation where the requester may write, unless it was deleted. A team the
 * customer blocked changes nothing there (`403 blocked_by_customer`), except taking its own
 * messages back (`evenIfBlocked`).
 */
export async function loadMessageToChange(req: Request, id: string, { evenIfBlocked = false } = {}) {
  const message = Types.ObjectId.isValid(id) ? await Message.findById(id) : null;
  if (!message || message.deletedAt) throw new HttpError(404, "not_found");
  const { conversation, forbidden } = await loadAuthorizedConversation(
    req,
    String(message.conversationId),
    "messages:send",
  );
  if (forbidden || !conversation) throw new HttpError(403, "forbidden");
  if (isStaff(req)) {
    const account = await Account.findById(conversation.accountId);
    if (!account || isBlockedStatus(await getApprovalStatus(account))) throw new HttpError(403, "account_blocked");
    if (conversation.blockedAt && !evenIfBlocked) throw new HttpError(403, "blocked_by_customer");
  }
  return { message, conversation };
}

/** Sets the requester's side's choice in a poll and tells both sides and the account's server. */
export async function votePoll(req: Request, id: string, optionIds: string[]): Promise<MessagePoll> {
  const { message, conversation } = await loadMessageToChange(req, id);
  optionIds = [...new Set(optionIds)];
  const poll = message.poll;
  if (!poll) throw new HttpError(400, "not_a_poll");
  if (optionIds.some((o) => !poll.options.some((option) => option.id === o))) {
    throw new HttpError(400, "option_not_found");
  }
  if (!poll.multiple && optionIds.length > 1) throw new HttpError(400, "only_one_option");
  const side = senderOf(req).senderType;
  const field = `poll.votes.${side}`;
  // Only this side's field, so both can vote at once.
  const updated = await Message.findByIdAndUpdate(
    message._id,
    optionIds.length ? { $set: { [field]: optionIds } } : { $unset: { [field]: 1 } },
    { new: true },
  );
  if (!updated) throw new HttpError(404, "not_found");
  await Promise.allSettled([
    publish(conversationChannelName(String(conversation._id)), "message.updated", toMessageDto(updated)),
    emitWebhookEvent(conversation.accountId, "poll.voted", {
      conversationId: String(conversation._id),
      messageId: String(updated._id),
      voter: side,
      optionIds,
    }),
  ]);
  return toMessageDto(updated).poll!;
}

/** The same, sent by the requester's side (a whole team speaks as the account) within `windowMs`. */
export async function loadOwnMessage(req: Request, id: string, windowMs: number, options: { evenIfBlocked?: boolean } = {}) {
  const loaded = await loadMessageToChange(req, id, options);
  if (loaded.message.senderType !== senderOf(req).senderType) throw new HttpError(403, "not_your_message");
  if (Date.now() - loaded.message.createdAt.getTime() > windowMs) throw new HttpError(409, "too_late");
  return loaded;
}

export async function editMessage(req: Request, messageId: string, text: string): Promise<MessageDto> {
  const { message, conversation } = await loadOwnMessage(req, messageId, EDIT_WINDOW_MS);
  if (!message.text) throw new HttpError(400, "only_text_can_be_edited");
  if (message.text !== text) {
    message.text = text;
    message.editedAt = new Date();
    await saveChangedMessage(conversation, message);
  }
  return toMessageDto(message);
}

/** Whether a customer keeps from teams when they read. */
export async function readReceiptsHidden(customerId: string): Promise<boolean> {
  const customer = await Customer.findById(customerId).select("hideReadReceipts");
  return Boolean(customer?.hideReadReceipts);
}

/** Marks every unread message from the other party as read. Returns the ids of those that changed. */
export async function markConversationRead(req: Request, conversationId: string): Promise<string[]> {
  const conversation = await requireConversation(req, conversationId, "messages:read");
  // Opening it is what a mark to come back to waited for.
  const owner = favoriteOwner(req);
  if (owner) {
    await ConversationPreference.updateOne(
      { ...owner, conversationId: conversation._id, markedUnread: true },
      { $unset: { markedUnread: 1, unreadFrom: 1, unreadFromMessageId: 1 } },
    );
  }
  // Reading a request tells the team nothing until it is accepted.
  if (!isStaff(req) && conversation.requestedAt) return [];

  const otherParty = isStaff(req) ? "customer" : "agent";
  // A customer who hides read receipts reads all the same, but the team is told "delivered".
  const hidden = !isStaff(req) && (await readReceiptsHidden(req.customerId!));
  const unread = await Message.find({
    conversationId: conversation._id,
    senderType: otherParty,
    status: { $ne: "read" },
  }).select("_id");
  const ids = unread.map((m) => m._id);

  if (ids.length) {
    const now = new Date();
    await Message.updateMany({ _id: { $in: ids } }, [
      {
        $set: {
          status: "read",
          readAt: now,
          deliveredAt: { $ifNull: ["$deliveredAt", now] },
          ...(hidden ? { receiptHidden: true } : {}),
        },
      },
    ], { updatePipeline: true });
    await publish(
      conversationChannelName(String(conversation._id)),
      hidden ? "messages.delivered" : "messages.read",
      hidden
        ? { conversationId: String(conversation._id), messageIds: ids.map(String), deliveredAt: now.toISOString() }
        : { conversationId: String(conversation._id), messageIds: ids.map(String), readAt: now.toISOString() },
    ).catch(() => {});
    await announceStatus(conversation, otherParty, hidden ? "delivered" : "read").catch(() => {});
    await announceRead(conversation, isStaff(req) ? "agent" : "customer").catch(() => {});
    if (!isStaff(req) && !hidden) {
      await emitWebhookEvent(conversation.accountId, "conversation.read", {
        conversationId: String(conversation._id),
        messageIds: ids.map(String),
        readAt: now.toISOString(),
      });
    }
  }
  return ids.map(String);
}

/** Stars or unstars a message for the requester alone. API tokens have no stars of their own. */
export async function setStarred(req: Request, messageId: string, starred: boolean): Promise<void> {
  const owner = favoriteOwner(req);
  if (!owner) throw new HttpError(403, "forbidden");
  const message = Types.ObjectId.isValid(messageId) ? await Message.findById(messageId) : null;
  if (!message || message.deletedAt) throw new HttpError(404, "not_found");
  await requireConversation(req, String(message.conversationId), "messages:read");
  if (starred) {
    await StarredMessage.updateOne(
      { ...owner, messageId: message._id },
      { $setOnInsert: { conversationId: message.conversationId } },
      { upsert: true },
    );
  } else {
    await StarredMessage.deleteOne({ ...owner, messageId: message._id });
  }
}

/** The requester's starred messages of a conversation, most recently starred first. */
export async function listStarred(req: Request, conversationId: string): Promise<MessageDto[]> {
  const owner = favoriteOwner(req);
  if (!owner) throw new HttpError(403, "forbidden");
  const conversation = await requireConversation(req, conversationId, "messages:read");
  const stars = await StarredMessage.find({ ...owner, conversationId: conversation._id })
    .sort({ createdAt: -1 })
    .limit(MAX_STARRED_SHOWN);
  const messages = await Message.find({ _id: { $in: stars.map((s) => s.messageId) }, deletedAt: { $exists: false } });
  const byId = new Map(messages.map((m) => [String(m._id), m]));
  return stars.flatMap((s) => {
    const message = byId.get(String(s.messageId));
    return message ? [toMessageDto(message)] : [];
  });
}

const MAX_STARRED_SHOWN = 500;

const MEDIA_FILTERS: Record<ConversationMediaKind, Record<string, unknown>> = {
  media: { "attachments.type": { $in: ["image", "video"] } },
  documents: { "attachments.type": "document" },
  links: { $or: [{ "linkPreview.url": { $exists: true } }, { text: { $regex: "(https?://|www\\.)", $options: "i" } }] },
};

/** Photos and videos, documents, or messages with links of a conversation, newest first. */
export async function listConversationMedia(
  req: Request,
  conversationId: string,
  { kind, limit, before }: { kind: ConversationMediaKind; limit: number; before?: string },
): Promise<{ messages: MessageDto[]; nextCursor?: string }> {
  const conversation = await requireConversation(req, conversationId, "messages:read");
  const page = await Message.find({
    conversationId: conversation._id,
    deletedAt: { $exists: false },
    ...(before ? { _id: { $lt: before } } : {}),
    ...MEDIA_FILTERS[kind],
    viewOnce: { $ne: true },
  })
    .sort({ _id: -1 })
    .limit(limit + 1);
  const messages = page.slice(0, limit);
  return {
    messages: messages.map((m) => toMessageDto(m)),
    nextCursor: page.length > limit ? String(messages.at(-1)!._id) : undefined,
  };
}

const STATUS_RANK = { sent: 0, delivered: 1, read: 2 } as const;

/**
 * Marks one message delivered or read for its recipient (the other side). The update is
 * conditional on the stored status, so two calls at once never take it backwards.
 */
export async function updateMessageStatus(
  req: Request,
  id: string,
  wanted: "delivered" | "read",
): Promise<MessageDto> {
  const message = Types.ObjectId.isValid(id) ? await Message.findById(id) : null;
  if (!message) throw new HttpError(404, "not_found");
  const { conversation, forbidden } = await loadAuthorizedConversation(
    req,
    String(message.conversationId),
    "messages:read",
  );
  if (forbidden || !conversation) throw new HttpError(403, "forbidden");
  const staff = isStaff(req);
  if (message.senderType === (staff ? "agent" : "customer")) throw new HttpError(403, "cannot_update_own_message");
  // Reading a request tells the team nothing until it is accepted.
  const status = !staff && conversation.requestedAt && wanted === "read" ? "delivered" : wanted;

  const below = (Object.keys(STATUS_RANK) as (keyof typeof STATUS_RANK)[]).filter(
    (s) => STATUS_RANK[s] < STATUS_RANK[status],
  );
  const now = new Date();
  const hidden = status === "read" && !staff && (await readReceiptsHidden(req.customerId!));
  const updated = await Message.findOneAndUpdate(
    { _id: message._id, status: { $in: below } },
    [
      {
        $set:
          status === "delivered"
            ? { status, deliveredAt: now }
            : {
                status,
                readAt: now,
                deliveredAt: { $ifNull: ["$deliveredAt", now] },
                ...(hidden ? { receiptHidden: true } : {}),
              },
      },
    ],
    { new: true, updatePipeline: true },
  );
  if (!updated) {
    // Already there or further: nothing changes, and nobody is told.
    const current = await Message.findById(message._id);
    return toMessageDto(current ?? message, { revealReceipt: !staff });
  }
  const told = toMessageDto(updated);
  await publish(conversationChannelName(String(updated.conversationId)), "message.status", told).catch(() => {});
  if (told.status !== "sent") await announceStatus(conversation, updated.senderType, told.status).catch(() => {});
  return toMessageDto(updated, { revealReceipt: !staff });
}

/** Takes a message back for both sides. Its content is erased, quotes of it and files included. */
export async function deleteMessage(req: Request, id: string): Promise<MessageDto> {
  // A team the customer blocked may still take back what it wrote.
  const { message, conversation } = await loadOwnMessage(req, id, DELETE_WINDOW_MS, { evenIfBlocked: true });
  const files = message.attachments.map((a) => a.s3Key);
  message.deletedAt = new Date();
  message.text = undefined;
  message.attachments = [];
  message.sticker = undefined;
  message.replyTo = undefined;
  message.linkPreview = undefined;
  message.location = undefined;
  message.contact = undefined;
  message.interactive = undefined;
  message.interactiveReply = undefined;
  message.poll = undefined;
  message.reactions = undefined;
  await Message.updateMany(
    { conversationId: conversation._id, "replyTo.messageId": message._id },
    { "replyTo.preview": messagePreview(message) },
  );
  await saveChangedMessage(conversation, message);
  for (const result of await Promise.allSettled(files.map((key) => deleteObject(key)))) {
    if (result.status === "rejected") req.log.error(result.reason, "could not delete an attachment");
  }
  return toMessageDto(message);
}

/** Adds, changes or takes back the requester's reaction. Each side has one per message. */
export async function reactToMessage(req: Request, id: string, emoji: string | null | undefined) {
  const { message, conversation } = await loadMessageToChange(req, id);
  const field = `reactions.${senderOf(req).senderType}`;
  // Only this side's field, so both can react at once.
  const updated = await Message.findByIdAndUpdate(
    message._id,
    emoji ? { $set: { [field]: emoji } } : { $unset: { [field]: 1 } },
    { new: true },
  );
  const reactions = toReactionsDto(updated?.reactions) ?? {};
  await publish(conversationChannelName(String(conversation._id)), "message.reaction", {
    messageId: String(message._id),
    reactions,
  }).catch(() => {});
  return reactions;
}

/**
 * Marks as delivered what the other party wrote in these conversations. Clients call it when an
 * inbox receives them, even if nobody opens the thread. Conversations out of reach are ignored.
 */
export async function markDelivered(req: Request, conversationIds: string[]): Promise<void> {
  const staff = isStaff(req);
  const mine = await Conversation.find({
    _id: { $in: conversationIds },
    ...(staff ? { accountId: { $in: await staffAccountIds(req, "messages:read") } } : { customerId: req.customerId }),
  }).select("_id accountId customerId");

  const waiting = await Message.find({
    conversationId: { $in: mine.map((c) => c._id) },
    senderType: staff ? "customer" : "agent",
    status: "sent",
  }).select("_id conversationId");
  if (!waiting.length) return;
  const now = new Date();
  // By status again: some may have been read meanwhile.
  await Message.updateMany(
    { _id: { $in: waiting.map((m) => m._id) }, status: "sent" },
    { status: "delivered", deliveredAt: now },
  );
  const byConversation = new Map<string, string[]>();
  for (const m of waiting) {
    const id = String(m.conversationId);
    byConversation.set(id, [...(byConversation.get(id) ?? []), String(m._id)]);
  }
  await Promise.allSettled(
    mine.flatMap((c) => {
      const conversationId = String(c._id);
      const messageIds = byConversation.get(conversationId);
      if (!messageIds) return [];
      return [
        publish(conversationChannelName(conversationId), "messages.delivered", {
          conversationId,
          messageIds,
          deliveredAt: now.toISOString(),
        }),
        announceStatus(c, staff ? "customer" : "agent", "delivered"),
      ];
    }),
  );
}

/** Each conversation keeps its own files: their key tells who may read them. */
function copyAttachments(attachments: AttachmentDoc[], to: HydratedDocument<ConversationDoc>) {
  return Promise.all(
    attachments.map(async (a) => {
      const s3Key = buildAttachmentKey({
        accountId: String(to.accountId),
        conversationId: String(to._id),
        mimeType: a.mimeType,
      });
      await copyObject(a.s3Key, s3Key);
      return { ...a, s3Key };
    }),
  );
}

/** A reservation that gives back what it counted once, however many times it is told to. */
function releasedOnce(reservation: Reservation): Reservation {
  let released = false;
  return {
    addContact: (customerId) => reservation.addContact(customerId),
    async release() {
      if (released) return;
      released = true;
      await reservation.release();
    },
  };
}

/** Copies that no message ended up holding. */
async function dropUnusedCopies(req: Request, copies: AttachmentDoc[]): Promise<void> {
  for (const { s3Key } of copies) {
    if (await Message.exists({ "attachments.s3Key": s3Key })) continue;
    await deleteObject(s3Key).catch((err: unknown) => req.log.error(err, "could not delete a forwarded copy"));
  }
}

/**
 * Copies a message into other conversations of the requester, marked as forwarded, through
 * `sendMessage`: the same checks as any send (blocked, message requests, approval, plan). Every
 * check runs first, and the plan is reserved for all of them, so it reaches all or none. With a
 * `clientId`, each conversation's copy gets it plus the conversation id, so a retry writes to no
 * one twice and returns what the first try stored.
 */
export async function forwardMessage(
  req: Request,
  id: string,
  conversationIds: string[],
  clientId?: string,
): Promise<MessageDto[]> {
  const original = Types.ObjectId.isValid(id) ? await Message.findById(id) : null;
  if (!original || original.deletedAt) throw new HttpError(404, "not_found");
  const source = await loadAuthorizedConversation(req, String(original.conversationId), "messages:read");
  if (!source.conversation) throw new HttpError(403, "forbidden");
  // A poll belongs to where it was asked.
  if (original.poll || original.viewOnce) throw new HttpError(400, "cannot_forward");

  const staff = isStaff(req);
  const { senderId } = senderOf(req);
  const clientIdFor = (conversationId: string) => (clientId ? `${clientId}:${conversationId}` : undefined);
  const targets: {
    conversation: HydratedDocument<ConversationDoc>;
    account: HydratedDocument<AccountDoc>;
    unverified: boolean;
    done?: HydratedDocument<MessageDoc>;
  }[] = [];
  for (const conversationId of conversationIds) {
    const { conversation, forbidden } = await loadAuthorizedConversation(req, conversationId, "messages:send");
    if (forbidden) throw new HttpError(403, "forbidden");
    const account = conversation && (await Account.findById(conversation.accountId));
    if (!conversation || !account) throw new HttpError(404, "not_found");
    const ownClientId = clientIdFor(conversationId);
    const done = ownClientId ? await Message.findOne({ senderId, clientId: ownClientId }) : null;
    const approvalStatus = await getApprovalStatus(account);
    if (!done) {
      if (staff && isBlockedStatus(approvalStatus)) throw new HttpError(403, "account_blocked");
      if (staff) await assertTeamMayWrite(conversation);
      else assertCustomerMayWrite(conversation);
    }
    targets.push({ conversation, account, unverified: approvalStatus === "pending", done: done ?? undefined });
  }

  const reservations = new Map<string, Reservation>();
  try {
    for (const { conversation, account, unverified, done } of staff ? targets : []) {
      if (done) continue;
      reservations.set(
        String(conversation._id),
        releasedOnce(await reserveSend(account, unverified, String(conversation.customerId))),
      );
    }
  } catch (err) {
    await Promise.all([...reservations.values()].map((reservation) => reservation.release()));
    throw err;
  }

  const { text, attachments, sticker, location, contact } = original.toObject();
  const messages: MessageDto[] = [];
  let next = 0;
  try {
    for (; next < targets.length; next++) {
      const { conversation, done } = targets[next]!;
      if (done) {
        messages.push(toMessageDto(done));
        continue;
      }
      const conversationId = String(conversation._id);
      const copies = await copyAttachments(attachments, conversation);
      const reservation = reservations.get(conversationId);
      reservations.delete(conversationId);
      try {
        const sent = await sendMessage(
          req,
          {
            conversationId,
            text,
            location,
            contact,
            attachments: copies.length ? copies : undefined,
            clientId: clientIdFor(conversationId),
          } as SendMessageRequest,
          { forwarded: true, sticker, reservation },
        );
        if (!sent.created) await dropUnusedCopies(req, copies);
        messages.push(sent.message);
      } catch (err) {
        // sendMessage may have given it back already; once is all it takes.
        await reservation?.release();
        await dropUnusedCopies(req, copies);
        throw err;
      }
    }
  } catch (err) {
    await Promise.all([...reservations.values()].map((reservation) => reservation.release()));
    throw err;
  }
  return messages;
}
