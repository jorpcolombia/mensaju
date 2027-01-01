import type { LinkVisitInput, Utm } from "./linkVisits.js";
import type {
  Account,
  AccountAccessEntry,
  AccountPermission,
  ApiAttachment,
  ApiTokenScope,
  ApiToken,
  Attachment,
  AttachmentType,
  Conversation,
  Customer,
  IdentifierType,
  AutoReplies,
  Label,
  LabelColor,
  Message,
  MessagePoll,
  MessageContact,
  MessageLocation,
  MessageReactions,
  MessageSenderType,
  MyAccount,
  NameReview,
  ObjectIdString,
  Organization,
  OrganizationMember,
  OrgRole,
  QuickReply,
  ScheduledMessage,
  ConversationNote,
  TeamMember,
  KlipyPick,
  Sticker,
  StickerPack,
  User,
} from "./models.js";
import type { Language } from "./languages.js";
import type { Plan, PlanLimits, PlanStatus } from "./plans.js";

// ---- Staff-scoped (Clerk session) ----

/** The signed-in user, the organizations they belong to, and every account they can reach. */
export interface MeResponse {
  user: User;
  memberships: { organization: Organization; role: OrgRole }[];
  accounts: MyAccount[];
  /** A platform admin: they also see the review sections. */
  isAdmin: boolean;
}

export interface RequestVerificationRequest {
  /** What the reviewers should know: who you are, your website, what you will send. */
  note?: string;
}
export interface RequestOrganizationVerificationResponse {
  organization: Organization;
}
export interface RequestAccountVerificationResponse {
  account: MyAccount;
}

export interface CreateOrganizationRequest {
  name: string;
  description?: string;
  /** At most MAX_WEBSITES. */
  websites?: string[];
}
export interface CreateOrganizationResponse {
  organization: Organization;
}

export interface UpdateOrganizationProfileRequest {
  name?: string;
  description?: string;
  /** At most MAX_WEBSITES. */
  websites?: string[];
  /** S3 key from a previous avatar presign; null removes the photo. */
  avatarKey?: string | null;
  /** null: each person's browser decides. */
  language?: Language | null;
  /** true shows its accounts in the public directory while it is verified; they stay out until then. */
  inDirectory?: boolean;
}
export interface UpdateOrganizationProfileResponse {
  organization: Organization;
}

export interface ListOrganizationMembersResponse {
  members: OrganizationMember[];
}
export interface UpdateOrganizationMemberRequest {
  role: OrgRole;
}

export interface InviteMemberRequest {
  email: string;
  role: OrgRole;
}
export interface InviteMemberResponse {
  inviteId: string;
}
export interface AcceptInviteRequest {
  inviteId: string;
}
export interface AcceptInviteResponse {
  organization: Organization;
  role: OrgRole;
}

export interface CreateAccountRequest {
  name: string;
  description?: string;
}
export interface CreateAccountResponse {
  account: MyAccount;
}
export interface ListAccountsResponse {
  accounts: MyAccount[];
}
export interface GetAccountResponse {
  account: MyAccount;
}

export interface UpdateAccountRequest {
  name?: string;
  description?: string;
  /**
   * S3 key from a previous avatar presign; null removes the photo. Organization accounts
   * only: a personal account shows its owner's Clerk photo.
   */
  avatarKey?: string | null;
  /**
   * An individual account chooses its whole name; null goes back to the link with the id. An
   * organization account chooses only the channel, "<channel>" or "<organization>/<channel>",
   * once its organization is verified (before, 409 link_name_requires_verification); null goes
   * back to the channel from its name. The link it had keeps working.
   */
  linkName?: string | null;
  country?: string | null;
  timeZone?: string | null;
  /** null shows the app to each person in their own. */
  language?: Language | null;
  /** At most MAX_WEBSITES. */
  websites?: string[];
  /**
   * Individual accounts only: true shows it in the public directory while it is verified. Those of an organization
   * follow the organization's (400 directory_of_the_organization).
   */
  inDirectory?: boolean;
}
export interface UpdateAccountResponse {
  account: MyAccount;
}

export interface PresignAvatarRequest {
  mimeType: string;
  sizeBytes: number;
}
export interface PresignAvatarResponse {
  uploadUrl: string;
  s3Key: string;
  expiresAt: string;
}

export interface ListAccountAccessResponse {
  entries: AccountAccessEntry[];
}
export interface SetAccountAccessRequest {
  permissions: AccountPermission[];
}

export interface CreateApiTokenRequest {
  name: string;
  scopes: ApiTokenScope[];
  /** ISO timestamp; omit for a token that does not expire. */
  expiresAt?: string;
}
export interface CreateApiTokenResponse {
  token: ApiToken;
  /** The full secret. Shown only once. */
  secret: string;
}
export interface UpdateApiTokenRequest {
  name?: string;
  scopes?: ApiTokenScope[];
}
export interface ListApiTokensResponse {
  tokens: ApiToken[];
}

export interface ListConversationsResponse {
  conversations: Conversation[];
  nextCursor?: string;
  /** How many the requester archived; they are left out unless asked for. */
  archivedCount?: number;
  /** Customers only: message requests waiting for them, which are listed apart (`requests=true`). */
  requestCount?: number;
}
export interface GetConversationResponse {
  conversation: Conversation;
}
export interface UpdateConversationRequest {
  /** null removes the name. */
  customerName?: string | null;
  /** The account's own identifier for the contact; null removes it. Taken by another contact: `409 external_id_taken`. */
  externalId?: string | null;
}
export interface UpdateConversationPreferencesRequest {
  pinned?: boolean;
  archived?: boolean;
  muted?: boolean;
  /** Shows it as unread to the requester until they open it. */
  unread?: boolean;
  /**
   * Marks it unread from this message on (one the other party wrote): what came since counts as
   * unread to the requester until they open it. Implies `unread: true`.
   */
  unreadFromMessageId?: string;
}

export type AutoRepliesResponse = AutoReplies;
export type UpdateAutoRepliesRequest = Partial<AutoReplies>;

export interface ListNotesResponse {
  notes: ConversationNote[];
  nextCursor?: string;
}
export interface CreateNoteRequest {
  text: string;
  /** Ids of team members to notify, from `GET /conversations/:id/team`. */
  mentions?: string[];
}
export interface NoteResponse {
  note: ConversationNote;
}
export interface ListTeamResponse {
  members: TeamMember[];
}

/** Turns disappearing messages on for one of the allowed times, or off with null. */
export interface SetDisappearingRequest {
  afterMs: number | null;
}
export interface OpenViewOnceResponse {
  /** Valid for a few minutes; the file is removed soon after. */
  url: string;
  type: "image" | "video";
  mimeType: string;
}

export interface ScheduleMessageRequest {
  text: string;
  /** ISO date, from one minute to 90 days ahead. */
  sendAt: string;
}
export interface ScheduledMessageResponse {
  scheduled: ScheduledMessage;
}
export interface ListScheduledMessagesResponse {
  scheduled: ScheduledMessage[];
}

/** The requester's side's choice in a poll; an empty list takes its vote back. */
export interface VotePollRequest {
  optionIds: string[];
}
export interface VotePollResponse {
  poll: MessagePoll;
}

export interface ListLabelsResponse {
  labels: Label[];
}
export interface CreateLabelRequest {
  accountId: string;
  name: string;
  color: LabelColor;
}
export interface UpdateLabelRequest {
  name?: string;
  color?: LabelColor;
}
export interface LabelResponse {
  label: Label;
}
/** Replaces the labels of a conversation: all of them must be its account's. */
export interface SetConversationLabelsRequest {
  labelIds: string[];
}

export interface ListQuickRepliesResponse {
  quickReplies: QuickReply[];
}
export interface CreateQuickReplyRequest {
  accountId: string;
  shortcut: string;
  text: string;
}
export interface UpdateQuickReplyRequest {
  shortcut?: string;
  text?: string;
}
export interface QuickReplyResponse {
  quickReply: QuickReply;
}

/** What a customer lets the teams that write to them know. */
export interface CustomerPrivacy {
  /** Teams see when they last used the app. */
  showLastSeen: boolean;
  /** Teams see when they read their messages. */
  sendReadReceipts: boolean;
}

/** The requester's starred messages of a conversation, most recently starred first. */
export interface ListStarredMessagesResponse {
  messages: Message[];
}

export type ConversationMediaKind = "media" | "documents" | "links";

/** Photos and videos, documents, or messages with links of a conversation, newest first. */
export interface ListConversationMediaResponse {
  messages: Message[];
  nextCursor?: string;
}

/** Sent every few seconds while someone writes or records, so the other side can see it. */
export interface TypingRequest {
  kind: TypingKind;
}
export type TypingKind = "text" | "audio";

export interface ListMessagesResponse {
  messages: Message[];
  nextCursor?: string;
}

export interface MessageMatch {
  id: string;
  senderType: MessageSenderType;
  /** The text around the match. */
  text: string;
  createdAt: string;
}
export interface SearchMessagesResponse {
  /** Newest first. */
  matches: MessageMatch[];
}

export interface EditMessageRequest {
  text: string;
}
export interface MessageResponse {
  message: Message;
}
export interface ForwardMessageRequest {
  conversationIds: string[];
  /**
   * Unique per forward (at most 36 characters, e.g. a UUID). Each copy is stored with it plus its
   * conversation id, so a retry returns the copies already made instead of new ones.
   */
  clientId?: string;
}
export interface ForwardMessageResponse {
  messages: Message[];
}

export interface SendMessageRequest {
  conversationId?: string;
  /**
   * The account a message is sent from. A customer uses it to start a new conversation;
   * a staff user needs it with `customer` (an API token already implies its account).
   */
  accountId?: string;
  /** Staff only: message a customer by identifier, creating the thread if needed. */
  customer?: ResolveCustomerRequest & {
    /** Saved as the conversation's `customerName`. */
    name?: string;
    /** Saved as the conversation's `externalId`, the account's own identifier for the contact. */
    externalId?: string;
  };
  text?: string;
  attachments?: Attachment[];
  /** Sent alone, without text or attachments. */
  stickerId?: string;
  /** A GIF or sticker from KLIPY, sent alone like `stickerId`. It comes back in the message's `sticker`. */
  klipy?: KlipyPick;
  /** A place on the map, sent alone. */
  location?: MessageLocation;
  /** A person's card, sent alone. */
  contact?: MessageContact;
  /** Staff only: buttons or a list under `text`. Option ids default to "1", "2"… */
  interactive?: {
    type: "buttons" | "list";
    options: { id?: string; title: string; description?: string }[];
    button?: string;
  };
  /** Customers only: the option they tap of a message with buttons or a list. Its title becomes the text. */
  interactiveReply?: { messageId: string; optionId: string };
  /** With one photo or video only: the recipient can open it once. */
  viewOnce?: boolean;
  /** A poll, sent alone. */
  poll?: { question: string; options: string[]; multiple?: boolean };
  /** Message of the same conversation this one answers. */
  replyToId?: string;
  /** Any id unique to this message. Sending it again returns the first message instead of a copy. */
  clientId?: string;
}
export interface SendMessageResponse {
  message: Message;
}

export interface UpdateMessageStatusRequest {
  status: "delivered" | "read";
}

export interface MarkConversationReadResponse {
  messageIds: string[];
}

/** Reported by a client once these conversations are on the device, read or not. */
export interface MarkDeliveredRequest {
  conversationIds: string[];
}

export interface ReactToMessageRequest {
  /** null takes the reaction back. */
  emoji: string | null;
}
export interface ReactToMessageResponse {
  reactions: MessageReactions;
}

/** What can be sent in a conversation, plus the requester's own favorites. */
/** GET /stickers/klipy: what the app needs to search KLIPY itself. */
export interface KlipyConfigResponse {
  /** null when this server has no KLIPY key: then GIFs are not offered. */
  appKey: string | null;
  /** KLIPY's `customer_id` for whoever asks: the same every time, and not their id here. */
  customerId: string;
}
export interface ListStickersResponse {
  packs: StickerPack[];
  favorites: Sticker[];
}
export interface ListStickerPacksResponse {
  packs: StickerPack[];
}
export interface StickerPackResponse {
  pack: StickerPack;
}
export interface StickerResponse {
  sticker: Sticker;
}

export interface AttachmentUrlResponse {
  url: string;
}

/** The versions of the Android app the server still serves (`versionCode`s, from its `User-Agent`). */
export interface AndroidAppConfig {
  /** Builds below this get `426 app_outdated` on every call and must update. 0 = none. */
  minVersionCode: number;
  /** Builds below this still work but are asked to update. Never below `minVersionCode`. */
  latestVersionCode: number;
  /** Where to update the app (its store page). */
  updateUrl: string;
}
/** The same for the iOS app, by its build number (`CFBundleVersion`, from its `User-Agent`). */
export interface IosAppConfig {
  /** Builds below this get `426 app_outdated` on every call and must update. 0 = none. */
  minBuild: number;
  /** Builds below this still work but are asked to update. Never below `minBuild`. */
  latestBuild: number;
  /** Where to update the app (its App Store page). */
  updateUrl: string;
}
/** GET /app-config: public, answered to any build, also those below the minimum. */
export interface AppConfigResponse {
  android: AndroidAppConfig;
  ios: IosAppConfig;
}
/** The body of `426 app_outdated`, for a call from a build of the apps below the minimum. */
export interface AppOutdatedResponse {
  error: "app_outdated";
  /** The Android minimum, in answers to Android. */
  minVersionCode?: number;
  /** The iOS minimum, in answers to iOS. */
  minBuild?: number;
  updateUrl: string;
}

export type DevicePlatform = "ios" | "android" | "web";
export interface RegisterDeviceRequest {
  platform: DevicePlatform;
  /** For a browser, the endpoint of its push subscription. */
  token: string;
  /** Required for a browser: the keys of its push subscription. */
  keys?: { p256dh: string; auth: string };
}
export interface WebPushKeyResponse {
  /** The `applicationServerKey` browsers subscribe with. */
  publicKey: string;
}

export interface PresignAttachmentRequest {
  mimeType: string;
  sizeBytes: number;
  type: Attachment["type"];
  /** Required for documents. */
  fileName?: string;
  conversationId: string;
}
/** POST /broadcast-lists/:id/attachments/presign — a file for a message to the whole list. */
export type PresignBroadcastAttachmentRequest = Omit<PresignAttachmentRequest, "conversationId">;
export interface PresignAttachmentResponse {
  uploadUrl: string;
  s3Key: string;
  expiresAt: string;
}

export interface AblyTokenRequest {
  /**
   * The only conversation to listen to; null for none. Left out, the token covers the notifications
   * channels and the most recent conversations.
   */
  conversationId?: string | null;
}
/**
 * `conversation.created` and `conversation.updated` on a notifications channel. A new message comes
 * with what an inbox shows of it; without `messageId`, something already there changed.
 */
export interface ConversationChangedEvent {
  conversationId: string;
  accountId: string;
  messageId?: string;
  senderType?: MessageSenderType;
  lastMessageAt?: string;
  lastMessagePreview?: string;
}
/** `conversation.read`, only to the side that read it, for their other devices and teammates. */
export interface ConversationReadEvent {
  conversationId: string;
}

export interface AblyTokenResponse {
  keyName: string;
  clientId: string;
  ttl: number;
  capability: string;
  timestamp: number;
  nonce: string;
  mac: string;
}

export interface ResolveCustomerRequest {
  type: IdentifierType;
  value: string;
}
export interface ResolveCustomerResponse {
  customer: Customer;
}

// ---- Customer-scoped ----

export type OtpChannel = "sms" | "whatsapp";

/** GET /auth/methods — the ways to get a code that this server has configured. Clerk is always there. */
export interface AuthMethodsResponse {
  otpChannels: OtpChannel[];
  /** Whether a person can get in by sending a code to Mensaju's WhatsApp. */
  whatsappLogin: boolean;
  /** Cloudflare Turnstile site key: when present, `POST /auth/otp/request` needs a `captchaToken`. */
  captchaSiteKey?: string;
}

/**
 * POST /auth/whatsapp/start — `code` goes to Mensaju's WhatsApp, which `url` opens with the message
 * written. `id` is a secret of the browser that asked: with it, /auth/whatsapp/status says when the
 * message arrived and /auth/otp/verify or /auth/clerk let in.
 */
export interface WhatsAppLogin {
  id: string;
  code: string;
  url: string;
  expiresAt: string;
}
/** POST /auth/whatsapp/status, with `{ id }`. Answers `410 login_expired` after a few minutes. */
export interface WhatsAppLoginStatusResponse {
  ready: boolean;
}

/** That a phone is theirs: the code we sent to it, or the sign-in they confirmed from its WhatsApp. */
export type PhoneProof =
  | { phone: string; code: string; whatsappLoginId?: undefined }
  | { whatsappLoginId: string; phone?: undefined; code?: undefined };
type NoProof = { phone?: undefined; code?: undefined; whatsappLoginId?: undefined };

/**
 * POST /auth/clerk, with a Clerk session token — a customer session for that person. Answers
 * `409 phone_required` until they prove a phone, in Clerk or here.
 */
export type ClerkSignInRequest = PhoneProof | NoProof;
export interface ClerkSignInResponse {
  token: string;
  customer: Customer;
}

export interface RequestOtpRequest {
  channel: OtpChannel;
  phone: string;
  /** The Turnstile token, when `GET /auth/methods` gave a `captchaSiteKey`. */
  captchaToken?: string;
}

export type VerifyOtpRequest = PhoneProof;
export interface VerifyOtpResponse {
  token: string;
  customer: Customer;
  /**
   * A Clerk sign-in token (`ticket` strategy) for the same person, so whoever enters with their phone
   * has the same session as everyone else and can open an organization. Missing where the server can't
   * make one: they go on with `token` alone.
   */
  signInTicket?: string;
}

/** GET /customers/me/phone: the number they are reached at. */
export interface CustomerPhoneResponse {
  phone: string | null;
}
/**
 * POST /customers/me/phone, with a proof of the new number (a code from `POST /auth/otp/request`, or a
 * WhatsApp sign-in): it replaces the old one, which stops leading to them. `409 phone_in_use` when
 * someone else signs in with it.
 */
export type ChangePhoneRequest = PhoneProof;

/**
 * Entering the app on a phone by scanning a code the web shows. `waiting`: not scanned yet; `scanned`:
 * the web asks whether to let `device` in; `approved` / `rejected`: what the person answered.
 */
export type QrLoginState = "waiting" | "scanned" | "approved" | "rejected";
/** POST /auth/qr (signed in with Clerk). `content` goes in the QR. Expires in a few minutes (`410 login_expired`). */
export interface QrLogin {
  id: string;
  content: string;
  expiresAt: string;
}
/** GET /auth/qr/:id, for the web that showed it. */
export interface QrLoginWebStatus {
  state: QrLoginState;
  device?: string;
}
/** POST /auth/qr/scan, from the app, with the secret after `#` in `content` and the phone's name. */
export interface QrLoginScanRequest {
  secret: string;
  device: string;
}
/** POST /auth/qr/status, from the app, with `{ secret }`. `signInTicket` once approved, only once. */
export interface QrLoginAppStatus {
  state: QrLoginState;
  signInTicket?: string;
}

export interface AccountDirectoryEntry {
  id: string;
  name: string;
  description?: string;
  avatarUrl?: string;
  /** The name in its public link (`accountLinkPath`). */
  linkName?: string;
}
/**
 * `GET /accounts/directory`, by name, in pages of `limit` (1–500, 500 by default) from `cursor`. `q`
 * (at most 100 characters) leaves those with it in the name or description, whatever the case and accents.
 */
export interface ListAccountDirectoryResponse {
  accounts: AccountDirectoryEntry[];
  /** There are more: ask again with `cursor` set to this. */
  nextCursor?: string;
}

/** GET /accounts/link/:name — what anyone who opens an account's link sees. */
export interface AccountLinkResponse {
  account: AccountDirectoryEntry & {
    verified: boolean;
    country?: string;
    timeZone?: string;
    language?: Language;
    /** Its own, or its organization's. */
    websites: string[];
  };
}

export interface StartConversationRequest {
  accountId: string;
  /** Sent by the page of the account's link: kept as a link visit the account's API lists. */
  visit?: LinkVisitInput;
}
export interface StartConversationResponse {
  conversation: Conversation;
}

// ---- Admin-scoped ----

/** `GET /admin/organizations` takes `cursor` (this `nextCursor`) and `limit` (1–200, 100 by default). */
export interface ListPendingOrganizationsResponse {
  organizations: Organization[];
  /** There are more: ask again with `cursor` set to this. */
  nextCursor?: string;
}

/** `GET /admin/accounts` takes the same `cursor` and `limit`; `/admin/organizations/:id/accounts` is not paged. */
export interface ListAdminAccountsResponse {
  accounts: Account[];
  nextCursor?: string;
}

/**
 * `GET /admin/search?q=`: what matches a name, link name, website, owner's name, report note or id.
 * `accounts` holds both kinds; an organization's account carries its `organizationId`.
 */
export interface AdminSearchResponse {
  organizations: Organization[];
  accounts: Account[];
  reports: AccountReport[];
}

/** `limits` only for Enterprise; without a number, that limit does not apply. */
export interface SetPlanRequest {
  plan: Plan;
  limits?: PlanLimits;
}
/** GET …/plan of an organization or a personal account, and the admin's PUT. */
export interface PlanResponse {
  plan: PlanStatus;
}

export interface OrganizationApprovalActionRequest {
  note?: string;
}

/** GET /admin/name-reviews: names and links that matched a brand or an insult. */
export interface AdminNameReview {
  kind: "organization" | "account";
  id: ObjectIdString;
  /** The name it has now, which customers see until the new one is approved. */
  currentName: string;
  linkName?: string;
  /** For accounts of an organization. */
  organizationId?: ObjectIdString;
  organizationName?: string;
  /** Who asked for it. */
  requestedByName?: string;
  review: NameReview;
}
export interface ListNameReviewsResponse {
  reviews: AdminNameReview[];
}
/** POST /admin/name-reviews/:kind/:id/{approve,reject}. */
export interface NameReviewDecisionRequest {
  note?: string;
}

// ---- Public site ----

/** What kind of social-impact organization asks for a free or discounted plan. */
export const SOCIAL_IMPACT_KINDS = ["ngo", "foundation", "cooperative", "socialEnterprise", "education", "other"] as const;
export type SocialImpactKind = (typeof SOCIAL_IMPACT_KINDS)[number];

/** A company asking for a paid plan from the pricing page. */
export interface SalesContactRequest {
  plan: "premium" | "enterprise";
  company: string;
  website?: string;
  contactName: string;
  email: string;
  phone?: string;
  /** What they need, in their own words. */
  message?: string;
  /** Set by NGOs and other organizations with a relevant social impact, who may get the plan free or discounted. */
  socialImpact?: {
    kind: SocialImpactKind;
    /** Whom they serve and how, in their own words. */
    description: string;
    /** Legal registration or tax id, if they gave it. */
    registration?: string;
  };
}

/** Customers of one account who get the same message, each in their own conversation. */
export interface BroadcastList {
  id: string;
  accountId: string;
  accountName?: string;
  name: string;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}
export interface ListBroadcastListsResponse {
  lists: BroadcastList[];
  /** People a list may have, by the id of each account where the requester may send: it depends on the plan. */
  maxMembers: Record<string, number>;
}
export interface GetBroadcastListResponse {
  list: BroadcastList;
  /** The conversation with each member, as the staff inbox shows it. */
  members: Conversation[];
  /** People the list may have, as the plan allows. */
  maxMembers: number;
}
export interface CreateBroadcastListRequest {
  /** Required for staff; an API token's list is always of its own account. */
  accountId?: string;
  name: string;
  /** Conversations of that account, one per member. None if left out. */
  conversationIds?: string[];
  /** Members by phone, email or ID document: each one's conversation with the account. */
  customers?: ResolveCustomerRequest[];
}
/**
 * POST /broadcast-lists/:id/members and POST /broadcast-lists/:id/members/remove: by conversation,
 * by customer, or both. Those already in (or not in) the list are ignored.
 */
export interface BroadcastMembersRequest {
  /** Conversations of the list's account. */
  conversationIds?: string[];
  /** Customers by phone, email or ID document; they must already have a conversation with the account. */
  customers?: ResolveCustomerRequest[];
}
export interface UpdateBroadcastListRequest {
  name?: string;
  conversationIds?: string[];
}
/**
 * POST /broadcast-lists/match — which of these people already have a conversation with the account,
 * to choose them for a list. Changes nothing.
 */
export interface MatchBroadcastMembersRequest {
  /** Implied for an API token: it belongs to one account. */
  accountId?: string;
  customers: ResolveCustomerRequest[];
}
export interface MatchBroadcastMembersResponse {
  /** Their conversations, once each, in the order they were sent. */
  members: Conversation[];
  /** Who has no conversation with the account yet, as sent. */
  notFound: ResolveCustomerRequest[];
}
export interface BroadcastListResponse {
  list: BroadcastList;
  /**
   * When adding by `customers`: those who have no conversation with the account yet, as they were
   * sent. Write to them first with POST /messages. The rest were added.
   */
  notFound?: ResolveCustomerRequest[];
}
export interface SendBroadcastRequest {
  text?: string;
  /** Uploaded with `POST /broadcast-lists/:id/attachments/presign`; each member gets a copy. */
  attachments?: Attachment[];
  /** Sent alone, without text or files. */
  stickerId?: string;
  /** A GIF or sticker from KLIPY, sent alone like `stickerId`. */
  klipy?: KlipyPick;
  /** Unique to this broadcast: sending it again never writes twice to anyone. */
  clientId: string;
}
export interface SendBroadcastResponse {
  /** Members who got it (or already had it from an earlier try). */
  sent: number;
  /** Members it did not reach, with the error code. */
  failed: { conversationId: string; error: string }[];
}

// ---- Message requests, blocking and reports -------------------------------

export type ReportReason = "spam" | "scam" | "offensive" | "other";
export interface ReportConversationRequest {
  reason: ReportReason;
  note?: string;
  /** Also blocks the account. */
  block: boolean;
}

export type ReportStatus = "open" | "dismissed" | "actioned";
export interface AccountReport {
  id: string;
  accountId: string;
  accountName?: string;
  organizationId?: string;
  reason: ReportReason;
  note?: string;
  /** What was written last when it was reported, as it was then. */
  messages: { senderType: MessageSenderType; preview: string; createdAt: string }[];
  status: ReportStatus;
  /** Open reports of the same account, this one included. */
  openReportsOfAccount?: number;
  reviewedAt?: string;
  createdAt: string;
}
export interface ListAccountReportsResponse {
  reports: AccountReport[];
}
export interface ReviewReportRequest {
  status: Exclude<ReportStatus, "open">;
}
export interface AccountReportResponse {
  report: AccountReport;
}

// ---- Webhooks ------------------------------------------------------------

export type WebhookEvent =
  | "message.created"
  | "message.updated"
  | "conversation.read"
  | "conversation.accepted"
  | "conversation.blocked"
  | "conversation.unblocked"
  | "conversation.labeled"
  | "poll.voted"
  | "conversation.disappearing"
  | "note.created"
  | "link.visited";
export const WEBHOOK_EVENTS: readonly WebhookEvent[] = [
  "message.created",
  "message.updated",
  "conversation.read",
  "conversation.accepted",
  "conversation.blocked",
  "conversation.unblocked",
  "conversation.labeled",
  "poll.voted",
  "conversation.disappearing",
  "note.created",
  "link.visited",
];

export interface Webhook {
  id: string;
  accountId: string;
  url: string;
  events: WebhookEvent[];
  enabled: boolean;
  /** Why it is off: someone turned it off, or it failed too many times in a row. */
  disabledReason?: "failures" | "manual";
  consecutiveFailures: number;
  lastSuccessAt?: string;
  lastFailureAt?: string;
  createdAt: string;
}
export interface ListWebhooksResponse {
  webhooks: Webhook[];
}
export interface CreateWebhookRequest {
  url: string;
  events: WebhookEvent[];
}
export interface CreateWebhookResponse {
  webhook: Webhook;
  /** Shown only now: it signs every delivery. */
  secret: string;
}
export interface UpdateWebhookRequest {
  url?: string;
  events?: WebhookEvent[];
  enabled?: boolean;
}
export interface WebhookResponse {
  webhook: Webhook;
}
export interface WebhookDelivery {
  id: string;
  eventId: string;
  event: WebhookEvent | "webhook.test";
  ok: boolean;
  statusCode?: number;
  error?: string;
  durationMs: number;
  createdAt: string;
}
export interface ListWebhookDeliveriesResponse {
  deliveries: WebhookDelivery[];
}

/** What the account's server receives, signed in the `Mensaju-Signature` header. */
export interface WebhookPayload<T = unknown> {
  id: string;
  type: WebhookEvent | "webhook.test";
  createdAt: string;
  accountId: string;
  data: T;
}

// ---- A customer's own data -------------------------------------------------

/** Everything Mensaju keeps about a customer, as they download it. */
export interface CustomerDataExport {
  exportedAt: string;
  customer: {
    id: string;
    displayName?: string;
    language?: string;
    identifiers: { type: IdentifierType; value: string }[];
    signInMethods: string[];
    createdAt: string;
    lastLoginAt?: string;
  };
  conversations: {
    account: string;
    startedAt: string;
    requestPending: boolean;
    blocked: boolean;
    /** Each time they opened it from the account's link, with what the link carried. */
    linkVisits?: { link?: string; text?: string; utm?: Utm; createdAt: string }[];
    messages: {
      from: "you" | "account";
      text?: string;
      sticker?: string;
      location?: MessageLocation;
      contact?: MessageContact;
      attachments: { type: AttachmentType; fileName?: string; mimeType: string; sizeBytes: number; url?: string }[];
      createdAt: string;
      editedAt?: string;
      deleted?: boolean;
    }[];
  }[];
  reports: { account: string; reason: ReportReason; note?: string; createdAt: string }[];
}

// ---- The API of an account's token ----------------------------------------

/** GET/PATCH /account: the profile of the token's account, as customers see it. */
export interface AccountProfile {
  id: string;
  name: string;
  description?: string;
  /** Downloads the photo with the same key, relative to the site's origin. Absent without one. */
  photoUrl?: string;
  /** Shown from its organization because the account has none of its own. */
  photoInherited?: boolean;
  /** The public link, relative to the site's origin. */
  link: string;
  linkName?: string;
  country?: string;
  timeZone?: string;
  language?: Language;
  websites: string[];
  verified: boolean;
}
export interface AccountProfileResponse {
  account: AccountProfile;
}
export interface UpdateAccountProfileRequest {
  name?: string;
  description?: string;
  linkName?: string | null;
  country?: string | null;
  timeZone?: string | null;
  language?: Language | null;
  websites?: string[];
}

/** POST /conversations/:id/files: a file sent as the request body, ready to go in a message. */
export interface UploadFileResponse {
  file: Omit<ApiAttachment, "url">;
}
