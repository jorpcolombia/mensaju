import type { Types } from "mongoose";
import type {
  ApiTokenDoc,
  ApprovalAuditLogDoc,
  ConversationDoc,
  CustomerDoc,
  MessageDoc,
  OrganizationDoc,
  UserDoc,
} from "@messages/db";
import type {
  ApiToken,
  ApprovalAuditLogEntry,
  Conversation,
  Customer,
  Message,
  Organization,
  User,
} from "@messages/shared-types";

type WithId<T> = T & { _id: Types.ObjectId };

function id(value: Types.ObjectId): string {
  return value.toString();
}

export function toOrganizationDto(doc: WithId<OrganizationDoc>): Organization {
  return {
    id: id(doc._id),
    name: doc.name,
    description: doc.description,
    websiteUrl: doc.websiteUrl,
    approvalStatus: doc.approvalStatus,
    approvedAt: doc.approvedAt?.toISOString(),
    approvedBy: doc.approvedBy ? id(doc.approvedBy as unknown as Types.ObjectId) : undefined,
    verificationRequestedAt: doc.verificationRequestedAt?.toISOString(),
    verificationNote: doc.verificationNote,
    decisionNote: doc.decisionNote,
    decidedAt: doc.decidedAt?.toISOString(),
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
    lastMessagePreview: doc.lastMessagePreview,
    unreadCount,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function toMessageDto(doc: WithId<MessageDoc>): Message {
  return {
    id: id(doc._id),
    conversationId: id(doc.conversationId as unknown as Types.ObjectId),
    accountId: id(doc.accountId as unknown as Types.ObjectId),
    senderType: doc.senderType,
    senderId: id(doc.senderId as unknown as Types.ObjectId),
    viaApiToken: doc.viaApiToken || undefined,
    text: doc.text,
    // Plain objects: these are Mongoose subdocuments, whose fields are lost when spread.
    attachments: doc.attachments.map((a) => ({
      type: a.type,
      s3Key: a.s3Key,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      durationMs: a.durationMs,
      width: a.width,
      height: a.height,
    })),
    status: doc.status,
    deliveredAt: doc.deliveredAt?.toISOString(),
    readAt: doc.readAt?.toISOString(),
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
    note: doc.note,
    createdAt: doc.createdAt.toISOString(),
  };
}
