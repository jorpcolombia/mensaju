import { Account, Conversation, ConversationPreference, Customer, Message, StarredMessage } from "@messages/db";
import type { AccountDoc, ConversationDoc, MessageDoc } from "@messages/db";
import { EDIT_WINDOW_MS, messagePreview } from "@messages/shared-types";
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
import { loadAuthorizedConversation, requireConversation, staffHasPermission } from "./conversationAccess.js";
import { searchPattern, snippet } from "./conversationSearch.js";
import { assertExternalIdFree } from "./conversations.js";
import { toMessageDto } from "./dto.js";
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
import { getObjectSize } from "./s3.js";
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

/** `created` is false when a previous try with the same `clientId` had already stored the message. */
export async function sendMessage(
  req: Request,
  input: SendMessageRequest,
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
  if (earlier) return { message: toMessageDto(earlier), created: false };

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
  const sticker = klipy
    ? klipySticker(klipy)
    : found
      ? { stickerId: found.id, label: found.label, animated: found.animated }
      : undefined;

  const answered =
    replyToId && conversation
      ? await Message.findOne({ _id: replyToId, conversationId: conversation._id })
      : null;
  if (replyToId && !answered) throw new HttpError(400, "reply_not_found");

  let reservation: Reservation | undefined;
  if (staff) {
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

/** A message in a conversation where the requester may write, unless it was deleted. */
export async function loadMessageToChange(req: Request, id: string) {
  const message = Types.ObjectId.isValid(id) ? await Message.findById(id) : null;
  if (!message || message.deletedAt) throw new HttpError(404, "not_found");
  const { conversation, forbidden } = await loadAuthorizedConversation(
    req,
    String(message.conversationId),
    "messages:send",
  );
  if (forbidden || !conversation) throw new HttpError(403, "forbidden");
  const account = await Account.findById(conversation.accountId);
  if (isStaff(req) && (!account || isBlockedStatus(await getApprovalStatus(account)))) {
    throw new HttpError(403, "account_blocked");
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
export async function loadOwnMessage(req: Request, id: string, windowMs: number) {
  const loaded = await loadMessageToChange(req, id);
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
    ]);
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
