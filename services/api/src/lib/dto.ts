import type { Types } from "mongoose";
import type {
  ApiTokenDoc,
  ApprovalAuditLogDoc,
  ConversationDoc,
  CustomerDoc,
  MessageDoc,
  NameReviewDoc,
  OrganizationDoc,
  UserDoc,
} from "@messages/db";
import type {
  ApiToken,
  ApprovalAuditLogEntry,
  Conversation,
  Customer,
  Message,
  MessageReactions,
  NameReview,
  Organization,
  User,
} from "@messages/shared-types";
import { toMessageSticker } from "./stickerUrl.js";

type WithId<T> = T & { _id: Types.ObjectId };

function id(value: Types.ObjectId): string {
  return value.toString();
}

/** Organizations from before there could be several have one, in a field of its own. */
export function websitesOf(doc: Pick<OrganizationDoc, "websites" | "websiteUrl">): string[] {
  return doc.websites ? [...doc.websites] : doc.websiteUrl ? [doc.websiteUrl] : [];
}

export function toNameReviewDto(doc: NameReviewDoc | undefined): NameReview | undefined {
  if (!doc) return undefined;
  return {
    name: doc.name,
    linkName: doc.linkName,
    terms: [...doc.terms],
    status: doc.status,
    requestedAt: doc.requestedAt.toISOString(),
    decisionNote: doc.decisionNote,
    decidedAt: doc.decidedAt?.toISOString(),
  };
}

export function toOrganizationDto(doc: WithId<OrganizationDoc>): Organization {
  return {
    id: id(doc._id),
    name: doc.name,
    description: doc.description,
    websites: websitesOf(doc),
    language: doc.language,
    inDirectory: Boolean(doc.showInDirectory),
    approvalStatus: doc.approvalStatus,
    approvedAt: doc.approvedAt?.toISOString(),
    approvedBy: doc.approvedBy ? id(doc.approvedBy as unknown as Types.ObjectId) : undefined,
    verificationRequestedAt: doc.verificationRequestedAt?.toISOString(),
    verificationNote: doc.verificationNote,
    decisionNote: doc.decisionNote,
    decidedAt: doc.decidedAt?.toISOString(),
    nameReview: toNameReviewDto(doc.nameReview),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toUserDto(doc: WithId<UserDoc>): User {
  return {
    id: id(doc._id),
    clerkUserId: doc.clerkUserId,
    displayName: doc.displayName,
    imageUrl: doc.imageUrl,
    language: doc.language,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toApiTokenDto(doc: WithId<ApiTokenDoc>): ApiToken {
  return {
    id: id(doc._id),
    accountId: id(doc.accountId),
    name: doc.name,
    prefix: doc.prefix,
    scopes: [...doc.scopes],
    createdBy: id(doc.createdBy),
    lastUsedAt: doc.lastUsedAt?.toISOString(),
    expiresAt: doc.expiresAt?.toISOString(),
    revokedAt: doc.revokedAt?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toCustomerDto(doc: WithId<CustomerDoc>): Customer {
  return {
    id: id(doc._id),
    identifiers: [],
    displayName: doc.displayName,
    authProviders: doc.authProviders.map((p) => ({
      provider: p.provider,
      providerUserId: p.providerUserId,
      linkedAt: p.linkedAt.toISOString(),
    })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toConversationDto(doc: WithId<ConversationDoc>, unreadCount?: number): Conversation {
  return {
    id: id(doc._id),
    accountId: id(doc.accountId as unknown as Types.ObjectId),
    customerId: id(doc.customerId as unknown as Types.ObjectId),
    lastMessageAt: doc.lastMessageAt?.toISOString(),
    // "Attachment" is what messages with only files were saved as before previews named them.
    lastMessagePreview: doc.lastMessagePreview === "Attachment" ? "📎 Archivo" : doc.lastMessagePreview,
    unreadCount,
    requestPending: doc.requestedAt ? true : undefined,
    blocked: doc.blockedAt ? true : undefined,
    disappearAfterMs: doc.disappearAfterMs,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toReactionsDto(reactions: MessageDoc["reactions"]): MessageReactions | undefined {
  if (!reactions?.agent && !reactions?.customer) return undefined;
  return { agent: reactions.agent, customer: reactions.customer };
}

/**
 * A message as both sides see it. One read by a customer who hides read receipts shows as delivered,
 * except to that customer (`revealReceipt`), whose own unread messages depend on it.
 */
export function toMessageDto(doc: WithId<MessageDoc>, { revealReceipt = false } = {}): Message {
  const hidden = doc.receiptHidden && !revealReceipt;
  return {
    id: id(doc._id),
    conversationId: id(doc.conversationId as unknown as Types.ObjectId),
    accountId: id(doc.accountId as unknown as Types.ObjectId),
    senderType: doc.senderType,
    senderId: id(doc.senderId as unknown as Types.ObjectId),
    viaApiToken: doc.viaApiToken || undefined,
    text: doc.text,
    // Plain objects: these are Mongoose subdocuments, whose fields are lost when spread.
    // A view-once file never travels with its message: it is opened through its own route.
    attachments: (doc.viewOnce ? [] : doc.attachments).map((a) => ({
      type: a.type,
      s3Key: a.s3Key,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      durationMs: a.durationMs,
      width: a.width,
      height: a.height,
      fileName: a.fileName,
      waveform: a.waveform?.length ? [...a.waveform] : undefined,
      transcript: a.transcript,
    })),
    sticker: doc.sticker && toMessageSticker(doc.sticker),
    replyTo: doc.replyTo && {
      messageId: id(doc.replyTo.messageId),
      senderType: doc.replyTo.senderType,
      preview: doc.replyTo.preview,
    },
    location: doc.location && {
      latitude: doc.location.latitude,
      longitude: doc.location.longitude,
      name: doc.location.name,
      address: doc.location.address,
    },
    contact: doc.contact && { name: doc.contact.name, phones: [...doc.contact.phones], emails: [...doc.contact.emails] },
    interactive: doc.interactive && {
      type: doc.interactive.type,
      options: doc.interactive.options.map(({ id, title, description }) => ({ id, title, description })),
      button: doc.interactive.button,
    },
    interactiveReply: doc.interactiveReply && {
      messageId: String(doc.interactiveReply.messageId),
      optionId: doc.interactiveReply.optionId,
    },
    poll: doc.poll && {
      question: doc.poll.question,
      options: doc.poll.options.map(({ id, text }) => ({ id, text })),
      multiple: doc.poll.multiple,
      votes: {
        ...(doc.poll.votes?.agent?.length ? { agent: [...doc.poll.votes.agent] } : {}),
        ...(doc.poll.votes?.customer?.length ? { customer: [...doc.poll.votes.customer] } : {}),
      },
    },
    linkPreview: doc.linkPreview && {
      url: doc.linkPreview.url,
      title: doc.linkPreview.title,
      description: doc.linkPreview.description,
      siteName: doc.linkPreview.siteName,
      thumbnail: doc.linkPreview.thumbnail,
    },
    reactions: toReactionsDto(doc.reactions),
    clientId: doc.clientId,
    status: hidden ? "delivered" : doc.status,
    deliveredAt: doc.deliveredAt?.toISOString(),
    readAt: hidden ? undefined : doc.readAt?.toISOString(),
    forwarded: doc.forwarded || undefined,
    automated: doc.automated || undefined,
    expiresAt: doc.expiresAt?.toISOString(),
    viewOnce: doc.viewOnce
      ? {
          type: doc.attachments[0]?.type === "video" ? "video" : "image",
          viewedAt: doc.viewedAt?.toISOString(),
        }
      : undefined,
    editedAt: doc.editedAt?.toISOString(),
    deletedAt: doc.deletedAt?.toISOString(),
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toAuditLogDto(doc: WithId<ApprovalAuditLogDoc>): ApprovalAuditLogEntry {
  return {
    id: id(doc._id),
    organizationId: doc.organizationId ? id(doc.organizationId) : undefined,
    accountId: doc.accountId ? id(doc.accountId) : undefined,
    adminId: doc.adminId ? id(doc.adminId) : undefined,
    requestedBy: doc.requestedBy ? id(doc.requestedBy) : undefined,
    action: doc.action,
    previousStatus: doc.previousStatus,
    newStatus: doc.newStatus,
    newPlan: doc.newPlan,
    note: doc.note,
    createdAt: doc.createdAt.toISOString(),
  };
}
