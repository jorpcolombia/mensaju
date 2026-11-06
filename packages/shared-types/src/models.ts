export type ObjectIdString = string;

export type ApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

export interface Organization {
  id: ObjectIdString;
  name: string;
  description?: string;
  websiteUrl?: string;
  approvalStatus: ApprovalStatus;
  approvedAt?: string;
  approvedBy?: ObjectIdString;
  createdAt: string;
  updatedAt: string;
}

export type OrgRole = "admin" | "member";

export interface User {
  id: ObjectIdString;
  clerkUserId: string;
  displayName: string;
  createdAt: string;
}

/** What a user or API token may do on an account. */
export const ACCOUNT_PERMISSIONS = ["messages:read", "messages:send"] as const;
export type AccountPermission = (typeof ACCOUNT_PERMISSIONS)[number];

export interface OrganizationMember {
  userId: ObjectIdString;
  displayName: string;
  role: OrgRole;
  createdAt: string;
}

export type AccountOwnerType = "organization" | "individual";

export interface Account {
  id: ObjectIdString;
  ownerType: AccountOwnerType;
  organizationId?: ObjectIdString;
  ownerUserId?: ObjectIdString;
  name: string;
  description?: string;
  /** Short-lived presigned URL of the profile photo. */
  avatarUrl?: string;
  /** Effective approval status: the organization's for organization accounts. */
  approvalStatus: ApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

/** An account as seen by a staff user: includes what they may do with it. */
export interface MyAccount extends Account {
  permissions: AccountPermission[];
  /** Can edit the profile, manage access and API tokens. */
  canManage: boolean;
}

export interface AccountAccessEntry {
  userId: ObjectIdString;
  displayName: string;
  orgRole: OrgRole;
  /** Organization admins have every permission implicitly. */
  implicit: boolean;
  permissions: AccountPermission[];
}

export interface ApiToken {
  id: ObjectIdString;
  accountId: ObjectIdString;
  name: string;
  prefix: string;
  scopes: AccountPermission[];
  createdBy: ObjectIdString;
  lastUsedAt?: string;
  expiresAt?: string;
  revokedAt?: string;
  createdAt: string;
}

export type IdentifierType = "phone" | "email" | "govId";

export interface CustomerIdentifier {
  type: IdentifierType;
  value: string;
  verifiedAt?: string;
}

export type CustomerAuthProviderName =
  | "sms_otp"
  | "whatsapp_otp"
  | "google"
  | "apple"
  | "facebook";

export interface CustomerAuthProvider {
  provider: CustomerAuthProviderName;
  providerUserId: string;
  linkedAt: string;
}

export interface Customer {
  id: ObjectIdString;
  identifiers: CustomerIdentifier[];
  displayName?: string;
  authProviders: CustomerAuthProvider[];
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: ObjectIdString;
  accountId: ObjectIdString;
  /** Display info of the account, so a customer can label the thread. */
  accountName?: string;
  accountAvatarUrl?: string;
  customerId: ObjectIdString;
  lastMessageAt?: string;
  lastMessagePreview?: string;
  /** Messages from the other party that the requester hasn't read yet. */
  unreadCount?: number;
  createdAt: string;
}

export type AttachmentType = "image" | "video" | "audio";

export interface Attachment {
  type: AttachmentType;
  s3Key: string;
  mimeType: string;
  sizeBytes: number;
  durationMs?: number;
  width?: number;
  height?: number;
  /** Short-lived presigned download URL; only populated on message list responses. */
  url?: string;
}

export type MessageSenderType = "agent" | "customer";
export type MessageStatus = "sent" | "delivered" | "read";

export interface Message {
  id: ObjectIdString;
  conversationId: ObjectIdString;
  accountId: ObjectIdString;
  senderType: MessageSenderType;
  senderId: ObjectIdString;
  /** True when staff-side message was sent with an API token rather than by a signed-in user. */
  viaApiToken?: boolean;
  text?: string;
  attachments: Attachment[];
  status: MessageStatus;
  deliveredAt?: string;
  readAt?: string;
  createdAt: string;
}

export interface Admin {
  id: ObjectIdString;
  clerkUserId: string;
  displayName: string;
  createdAt: string;
}

export type ApprovalAction = "approve" | "reject" | "suspend" | "reinstate";

export interface ApprovalAuditLogEntry {
  id: ObjectIdString;
  organizationId: ObjectIdString;
  adminId: ObjectIdString;
  action: ApprovalAction;
  previousStatus: ApprovalStatus;
  newStatus: ApprovalStatus;
  note?: string;
  createdAt: string;
}
