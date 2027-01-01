import type { Language } from "./languages.js";
import type { Plan } from "./plans.js";

export type ObjectIdString = string;

export type ApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

/**
 * A name or public link that matched a well-known brand or an insult. It is not used until a
 * platform admin approves it; meanwhile the organization or account keeps its current one.
 */
export interface NameReview {
  /** The name asked for. */
  name?: string;
  /** The public link asked for (accounts only). */
  linkName?: string;
  /** The brands or words it matched. */
  terms: string[];
  /** A rejected one stays until another name is asked for, so its note can be read. */
  status: "pending" | "rejected";
  requestedAt: string;
  decisionNote?: string;
  decidedAt?: string;
}

export interface Organization {
  id: ObjectIdString;
  name: string;
  description?: string;
  /** At most MAX_WEBSITES. */
  websites: string[];
  /** Short-lived presigned URL of the photo. */
  avatarUrl?: string;
  /** What the app is shown in to its team; its accounts speak it unless they choose another. */
  language?: Language;
  /** Whether its accounts show in the public directory while it is verified; false until it says so. */
  inDirectory: boolean;
  approvalStatus: ApprovalStatus;
  approvedAt?: string;
  approvedBy?: ObjectIdString;
  /** Set while a verification request waits for a platform admin. */
  verificationRequestedAt?: string;
  verificationNote?: string;
  /** The reviewer note of the latest admin decision. */
  decisionNote?: string;
  decidedAt?: string;
  /** A name waiting for a platform admin, or refused by one. */
  nameReview?: NameReview;
  createdAt: string;
  updatedAt: string;
}

export type OrgRole = "admin" | "member";

export interface User {
  id: ObjectIdString;
  clerkUserId: string;
  displayName: string;
  /** Clerk profile photo; also the photo of their personal account. */
  imageUrl?: string;
  /** The one they last used the app in. Their emails are written in it. */
  language?: Language;
  createdAt: string;
}

/** What a user or API token may do on an account. */
export const ACCOUNT_PERMISSIONS = ["messages:read", "messages:send"] as const;
export type AccountPermission = (typeof ACCOUNT_PERMISSIONS)[number];

/** What an API token may do: what a member may do on its account, or edit the account's profile. */
export const API_TOKEN_SCOPES = [...ACCOUNT_PERMISSIONS, "profile:write"] as const;
export type ApiTokenScope = (typeof API_TOKEN_SCOPES)[number];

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
  /** The name in its public link; without one, the link uses the id. */
  linkName?: string;
  /** ISO code, e.g. "CO". */
  country?: string;
  /** IANA name, e.g. "America/Bogota". */
  timeZone?: string;
  /** What the app is shown in to those who use this account. Unset, that of its organization. */
  language?: Language;
  /** At most MAX_WEBSITES; customers see them in its public link. */
  websites: string[];
  /** Individual accounts only: whether it shows in the public directory while it is verified; false until it says so. */
  inDirectory?: boolean;
  /** The photo is the organization's, because the account has none of its own. */
  avatarInherited?: boolean;
  /** Only in admin responses: the display name of an individual account's owner. */
  ownerName?: string;
  /** Effective approval status: the organization's for organization accounts. */
  approvalStatus: ApprovalStatus;
  /** Set while a verification request waits for a platform admin. */
  verificationRequestedAt?: string;
  verificationNote?: string;
  /** The reviewer note of the latest admin decision. */
  decisionNote?: string;
  decidedAt?: string;
  /** A name or link waiting for a platform admin, or refused by one. */
  nameReview?: NameReview;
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
  scopes: ApiTokenScope[];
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
  | "clerk"
  | "sms_otp"
  | "whatsapp_otp"
  | "google"
  | "apple";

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
  /** The account is verified: it earns the seal. */
  accountVerified?: boolean;
  customerId: ObjectIdString;
  /** What the account's team calls this customer; only in staff responses. */
  customerName?: string;
  /** The name the customer gave in their own profile, shown when the team has not named them; only in staff responses. */
  customerProfileName?: string;
  /** The phone the team wrote to in this thread, if it did; only in staff responses. */
  customerPhone?: string;
  /** The account's own identifier for this contact (a customer code…), unique in the account; only in staff responses. */
  externalId?: string;
  lastMessageAt?: string;
  lastMessagePreview?: string;
  /** In search results, the latest message that contains the search. */
  matchedText?: string;
  /** Who wrote last and how far it got, to show its ticks in the list. */
  lastMessage?: { senderType: MessageSenderType; status: MessageStatus };
  /** The requester's own preferences; nobody else sees them. */
  pinned?: boolean;
  archived?: boolean;
  muted?: boolean;
  /** The requester marked it to come back to: it shows as unread until they open it. */
  markedUnread?: boolean;
  /** Marked unread from this message on: the thread shows the unread divider there. */
  unreadFromMessageId?: ObjectIdString;
  /** Staff only: the account's labels on it. */
  labelIds?: ObjectIdString[];
  /** Staff only: when the customer last used the app, unless they hide it. */
  customerLastSeenAt?: string;
  /** Set by either side: new messages disappear this long after they are sent. */
  disappearAfterMs?: number;
  /** Messages from the other party that the requester hasn't read yet. */
  unreadCount?: number;
  /**
   * The team wrote first and the customer has not accepted yet. Writing back accepts; until then the
   * team may send at most MAX_REQUEST_MESSAGES.
   */
  requestPending?: boolean;
  /** The customer blocked the account: the team can't write to them. */
  blocked?: boolean;
  createdAt: string;
}

export interface InteractiveOption {
  /** Chosen by the sender; comes back in the customer's answer. */
  id: string;
  title: string;
  /** Lists only. */
  description?: string;
}
export interface MessageInteractive {
  /** Up to 3 buttons, or a list of up to 10 options. */
  type: "buttons" | "list";
  options: InteractiveOption[];
  /** What the button that opens a list says. */
  button?: string;
}
export interface InteractiveReply {
  messageId: ObjectIdString;
  optionId: string;
}
export interface MessagePoll {
  question: string;
  options: { id: string; text: string }[];
  /** Whether one may choose more than one option. */
  multiple: boolean;
  /** What each side chose. */
  votes: Partial<Record<MessageSenderType, string[]>>;
}

/** A text the team left to go out later. */
export interface ScheduledMessage {
  id: ObjectIdString;
  conversationId: ObjectIdString;
  text: string;
  sendAt: string;
  status: "pending" | "sent" | "failed" | "canceled";
  /** Why it could not go out, as an API error code. */
  error?: string;
  messageId?: ObjectIdString;
  createdAt: string;
}

/** A stretch of a weekday the team answers, in the account's time zone. */
export interface BusinessHours {
  /** 0 is Sunday. */
  day: number;
  /** "HH:MM", 24 hours; `to` after `from`. */
  from: string;
  to: string;
}

/** What an account answers on its own when a customer writes. */
export interface AutoReplies {
  /** To whoever writes for the first time, or after 14 days without a word. */
  greeting: { enabled: boolean; text: string };
  /** Outside business hours, at most once every 12 hours per conversation. */
  away: { enabled: boolean; text: string };
  /** When the team answers. Empty means the away message always goes out. */
  hours: BusinessHours[];
}

export type LabelColor = "gray" | "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "pink";

/** A tag an account's team puts on conversations. The customer never sees it. */
export interface Label {
  id: ObjectIdString;
  accountId: ObjectIdString;
  name: string;
  color: LabelColor;
}

/** A text an account's team sends often, written by typing "/" and its shortcut. */
export interface QuickReply {
  id: ObjectIdString;
  accountId: ObjectIdString;
  shortcut: string;
  /** May hold {nombre} (what the team calls the customer) and {cuenta} (the account's name). */
  text: string;
}

export type AttachmentType = "image" | "video" | "audio" | "document";

export interface Attachment {
  type: AttachmentType;
  s3Key: string;
  mimeType: string;
  sizeBytes: number;
  durationMs?: number;
  width?: number;
  height?: number;
  /** Documents only. */
  fileName?: string;
  /** Loudness over time, 0 to 100. Only voice notes have it: it is what tells them from other audio. */
  waveform?: number[];
  /** What is said in a voice note, added by the server shortly after it is sent. */
  transcript?: string;
  /** Short-lived presigned download URL; only populated on message list responses. */
  url?: string;
}

/**
 * A file as the API shows it to tokens and webhooks: where it is kept stays ours. `url` downloads it
 * with the same key, and is relative to the site's origin.
 */
export interface ApiAttachment extends Omit<Attachment, "s3Key" | "url"> {
  fileId: string;
  url: string;
}

/** A message as the API shows it to tokens and webhooks. */
export interface ApiMessage extends Omit<Message, "attachments"> {
  attachments: ApiAttachment[];
}

export interface Sticker {
  id: string;
  /** Public and permanent. Relative to the site's origin, or a full address for one from KLIPY. */
  url: string;
  label: string;
  animated: boolean;
  /**
   * Picked from KLIPY's catalog (`id` is `klipy:<slug>`): `url` is theirs, to load as it is, and it
   * can't be a favorite.
   */
  provider?: "klipy";
  /** A GIF from KLIPY rather than a sticker: shown larger, on its own size. */
  gif?: boolean;
  width?: number;
  height?: number;
}

/** A GIF or sticker picked from KLIPY, as the sender's app got it from KLIPY's API. */
export interface KlipyPick {
  type: "gif" | "sticker";
  slug: string;
  title?: string;
  /** One of the item's `file` URLs, from static.klipy.com, as KLIPY gave it. */
  url: string;
  width?: number;
  height?: number;
}

export interface StickerPack {
  id: string;
  name: string;
  stickers: Sticker[];
}

export type MessageSenderType = "agent" | "customer";
export type MessageStatus = "sent" | "delivered" | "read";

export interface MessageReply {
  messageId: ObjectIdString;
  senderType: MessageSenderType;
  preview: string;
}

export interface MessageLocation {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
}

/** A person's card: a name with phones and emails. */
export interface MessageContact {
  name: string;
  phones: string[];
  emails: string[];
}

/** The card of the first link of a message's text, added by the server shortly after it is sent. */
export interface LinkPreview {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  /** A small picture, as a data: address. */
  thumbnail?: string;
}

export type MessageReactions = Partial<Record<MessageSenderType, string>>;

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
  /** A sticker travels alone: such a message has no text or attachments. */
  sticker?: Sticker;
  replyTo?: MessageReply;
  linkPreview?: LinkPreview;
  /** A place on the map. Travels alone, like a sticker. */
  location?: MessageLocation;
  /** A person's card. Travels alone, like a sticker. */
  contact?: MessageContact;
  /** At most one emoji per side. */
  reactions?: MessageReactions;
  /** The id the sender gave the message, to match it with the copy they already show. */
  clientId?: string;
  status: MessageStatus;
  deliveredAt?: string;
  readAt?: string;
  /** When it disappears, sent while the conversation had disappearing messages on. */
  expiresAt?: string;
  /**
   * A photo or video the recipient opens once with `POST /messages/:id/open`. Its file never comes
   * in `attachments`; `viewedAt` says it was opened.
   */
  viewOnce?: { type: "image" | "video"; viewedAt?: string };
  /** Buttons or a list under the text, sent by the team. */
  interactive?: MessageInteractive;
  /** On a customer's answer: the option they tapped. */
  interactiveReply?: InteractiveReply;
  poll?: MessagePoll;
  forwarded?: boolean;
  /** Sent by the account on its own: a greeting or an away message. */
  automated?: boolean;
  editedAt?: string;
  /** Its sender took it back: there is no text, attachment or sticker left. */
  deletedAt?: string;
  createdAt: string;
}

export interface Admin {
  id: ObjectIdString;
  clerkUserId: string;
  displayName: string;
  createdAt: string;
}

/** `request` comes from the organization / account owner; the rest are done by platform admins. */
export type ApprovalAction = "request" | "approve" | "reject" | "suspend" | "reinstate" | "plan";
export type ApprovalDecision = Exclude<ApprovalAction, "request" | "plan">;

export interface ApprovalAuditLogEntry {
  id: ObjectIdString;
  /** Exactly one of organizationId / accountId is set. */
  organizationId?: ObjectIdString;
  accountId?: ObjectIdString;
  adminId?: ObjectIdString;
  requestedBy?: ObjectIdString;
  action: ApprovalAction;
  previousStatus: ApprovalStatus;
  newStatus: ApprovalStatus;
  /** Only for `plan`. */
  newPlan?: Plan;
  note?: string;
  createdAt: string;
}

/** A note the team leaves in a conversation for itself; the customer never sees it. */
export interface ConversationNote {
  id: ObjectIdString;
  conversationId: ObjectIdString;
  author: { type: "user" | "token"; id: ObjectIdString; name: string };
  text: string;
  /** Members of the team mentioned in it, who were notified. */
  mentions: TeamMember[];
  createdAt: string;
}

/** Someone of the team who reads an account's conversations, to mention in a note. */
export interface TeamMember {
  id: ObjectIdString;
  name: string;
  imageUrl?: string;
}
