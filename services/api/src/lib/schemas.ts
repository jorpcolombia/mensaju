import {
  isCountry,
  isLinkName,
  isTimeZone,
  LABEL_COLORS,
  LANGUAGES,
  LINK_VISITS_PAGE_SIZE,
  MAX_LINK_TEXT_LENGTH,
  MAX_UTM_LENGTH,
  MAX_BROADCAST_MEMBERS,
  MAX_BUSINESS_HOURS,
  MAX_BUTTONS,
  MAX_LIST_OPTIONS,
  MAX_OPTION_TITLE,
  MAX_POLL_OPTIONS,
  MIN_POLL_OPTIONS,
  MAX_FORWARD_TARGETS,
  MAX_LABELS,
  MAX_WEBSITES,
  PLANS,
  QUICK_REPLY_SHORTCUT,
  SOCIAL_IMPACT_KINDS,
  websiteUrl,
} from "@messages/shared-types";
import { z } from "zod";
import { klipyPickSchema } from "./klipy.js";
import { isPushServiceUrl } from "./webPush.js";

export const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "invalid_id");

/** Customers open these, so `javascript:` and the like stay out. Repeated ones are kept once. */
const websites = z
  .array(
    z.string().transform((text, ctx) => {
      const url = websiteUrl(text);
      if (!url) ctx.addIssue({ code: "custom", message: "invalid_website" });
      return url ?? "";
    }),
  )
  .max(MAX_WEBSITES, "too_many_websites")
  .transform((urls) => [...new Set(urls)]);

const attachmentType = z.enum(["image", "video", "audio", "document"]);
const fileName = z.string().trim().min(1).max(255);

const attachment = z.object({
  type: attachmentType,
  s3Key: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  durationMs: z.number().int().positive().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  fileName: fileName.optional(),
  waveform: z.array(z.number().int().min(0).max(100)).min(1).max(64).optional(),
});

/** A file uploaded with POST /conversations/:id/files: the API never shows where it is kept. */
export const fileId = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._+-]{0,150}$/, "invalid_file_id")
  .refine((id) => !id.includes(".."), "invalid_file_id");
const fileReference = z.strictObject({ fileId });
const sentAttachment = z.union([attachment, fileReference]);

const accountPermission = z.enum(["messages:read", "messages:send"]);
const permissionList = z
  .array(accountPermission)
  .max(2)
  .transform((p) => [...new Set(p)]);

const tokenScopeList = z
  .array(z.enum(["messages:read", "messages:send", "profile:write"]))
  .max(3)
  .transform((p) => [...new Set(p)]);

/** Text for one line of an email: no line breaks. */
const oneLine = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .transform((text) => text.replace(/\s+/g, " "));

export const salesContactSchema = z.object({
  plan: z.enum(["premium", "enterprise"]),
  company: oneLine(200),
  website: oneLine(300).optional(),
  contactName: oneLine(200),
  email: z.string().trim().max(320).email("invalid_email"),
  phone: oneLine(40).optional(),
  message: z.string().trim().min(1).max(2000).optional(),
  socialImpact: z
    .object({
      kind: z.enum(SOCIAL_IMPACT_KINDS),
      description: z.string().trim().min(1).max(2000),
      registration: oneLine(100).optional(),
    })
    .optional(),
});

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  websites: websites.optional(),
});

export const updateOrganizationProfileSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  websites: websites.optional(),
  avatarKey: z.string().min(1).max(1024).nullable().optional(),
  language: z.enum(LANGUAGES).nullable().optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(["admin", "member"]),
});

export const acceptInviteSchema = z.object({
  inviteId: z.string().min(1),
});

export const updateOrganizationMemberSchema = z.object({
  role: z.enum(["admin", "member"]),
});

/** A name, or "<organization>/<channel>" for an organization account (`applyLinkName` checks the rest). */
const linkNameField = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => v.split("/").length <= 2 && v.split("/").every(isLinkName), "invalid_link_name")
  .nullable()
  .optional();

export const createAccountSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
});

export const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(1000).optional(),
    avatarKey: z.string().min(1).max(1024).nullable().optional(),
    linkName: linkNameField,
    country: z.string().refine(isCountry, "invalid_country").nullable().optional(),
    timeZone: z.string().refine(isTimeZone, "invalid_time_zone").nullable().optional(),
    language: z.enum(LANGUAGES).nullable().optional(),
    websites: websites.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "nothing_to_update" });

/** PATCH /account, with an API token: the photo goes through PUT /account/photo instead. */
export const updateAccountProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(1000).optional(),
    linkName: linkNameField,
    country: z.string().refine(isCountry, "invalid_country").nullable().optional(),
    timeZone: z.string().refine(isTimeZone, "invalid_time_zone").nullable().optional(),
    language: z.enum(LANGUAGES).nullable().optional(),
    websites: websites.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "nothing_to_update" });

/** POST /conversations/:id/files: what the body alone does not say. */
export const uploadFileQuerySchema = z.object({ fileName: fileName.optional() });

export const presignAvatarSchema = z.object({
  mimeType: z.string().regex(/^image\//),
  sizeBytes: z.number().int().positive(),
});

export const setAccountAccessSchema = z.object({
  permissions: permissionList,
});

export const createApiTokenSchema = z.object({
  name: z.string().trim().min(1).max(100),
  scopes: tokenScopeList.refine((s) => s.length > 0, { message: "scopes_required" }),
  expiresAt: z.string().datetime().optional(),
});

export const updateApiTokenSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    scopes: tokenScopeList.refine((s) => s.length > 0, { message: "scopes_required" }).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "nothing_to_update" });

export const messageText = z.string().trim().min(1).max(4096);
export const customerName = z.string().trim().min(1).max(120);
/** The account's own identifier for a contact: a customer code, an affiliate number… Kept as typed. */
export const externalId = z.string().trim().min(1).max(64);

export const messageLocation = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  name: z.string().trim().min(1).max(120).optional(),
  address: z.string().trim().min(1).max(300).optional(),
});

export const messageContact = z.object({
  name: z.string().trim().min(1).max(120),
  phones: z.array(z.string().trim().min(3).max(40)).max(5).default([]),
  emails: z.array(z.string().trim().email().max(320)).max(5).default([]),
}).refine((c) => c.phones.length || c.emails.length, { message: "contact_needs_phone_or_email" });

/** What a message carries besides text and files. Each of them travels alone. */
const optionTitle = z.string().trim().min(1).max(MAX_OPTION_TITLE);
export const messageInteractive = z
  .object({
    type: z.enum(["buttons", "list"]),
    options: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(64).optional(),
          title: optionTitle,
          description: z.string().trim().min(1).max(72).optional(),
        }),
      )
      .min(1)
      .max(MAX_LIST_OPTIONS),
    button: optionTitle.optional(),
  })
  .refine((v) => v.type === "list" || v.options.length <= MAX_BUTTONS, { message: "too_many_buttons" })
  .refine((v) => v.type === "list" || v.options.every((o) => !o.description), { message: "buttons_have_no_description" })
  .refine((v) => v.type === "buttons" || v.button, { message: "list_button_required" })
  .transform((v) => ({ ...v, options: v.options.map((o, i) => ({ ...o, id: o.id ?? String(i + 1) })) }))
  .refine((v) => new Set(v.options.map((o) => o.id)).size === v.options.length, { message: "repeated_option_id" });

export const messagePoll = z.object({
  question: z.string().trim().min(1).max(255),
  options: z
    .array(z.string().trim().min(1).max(100))
    .min(MIN_POLL_OPTIONS)
    .max(MAX_POLL_OPTIONS)
    .refine((o) => new Set(o.map((x) => x.toLocaleLowerCase())).size === o.length, { message: "repeated_option" }),
  multiple: z.boolean().default(false),
});

export const votePollSchema = z.object({
  optionIds: z
    .array(z.string().min(1).max(8))
    .max(MAX_POLL_OPTIONS)
    .transform((ids) => [...new Set(ids)]),
});

const ALONE = ["stickerId", "klipy", "location", "contact", "poll"] as const;

export const sendMessageSchema = z
  .object({
    conversationId: objectId.optional(),
    accountId: objectId.optional(),
    customer: z
      .object({
        type: z.enum(["phone", "email", "govId"]),
        value: z.string().trim().min(1).max(320),
        name: customerName.optional(),
        externalId: externalId.optional(),
      })
      .optional(),
    text: messageText.optional(),
    attachments: z.array(sentAttachment).max(10).optional(),
    stickerId: z.string().min(1).max(64).optional(),
    klipy: klipyPickSchema.optional(),
    location: messageLocation.optional(),
    contact: messageContact.optional(),
    interactive: messageInteractive.optional(),
    interactiveReply: z.object({ messageId: objectId, optionId: z.string().min(1).max(64) }).optional(),
    poll: messagePoll.optional(),
    viewOnce: z.boolean().optional(),
    replyToId: objectId.optional(),
    clientId: z.string().min(1).max(64).optional(),
  })
  .refine((v) => v.conversationId ?? v.accountId ?? v.customer, {
    message: "conversationId_or_accountId_or_customer_required",
  })
  .refine((v) => v.text || v.attachments?.length || ALONE.some((k) => v[k]) || v.interactiveReply, {
    message: "text_or_attachments_or_sticker_required",
  })
  .refine((v) => !(v.stickerId || v.klipy) || (!v.text && !v.attachments?.length), {
    message: "sticker_goes_alone",
  })
  .refine(
    (v) =>
      ALONE.filter((k) => v[k]).length <= 1 &&
      (!(v.location || v.contact || v.poll) || (!v.text && !v.attachments?.length)),
    { message: "goes_alone" },
  )
  .refine(
    (v) => !v.viewOnce || (!v.text && v.attachments?.length === 1),
    { message: "view_once_needs_one_photo_or_video" },
  )
  .refine((v) => !v.interactive || (v.text && !v.attachments?.length && !ALONE.some((k) => v[k])), {
    message: "interactive_needs_text_alone",
  })
  .refine((v) => !v.interactiveReply || (!v.text && !v.attachments?.length && !ALONE.some((k) => v[k]) && !v.replyToId), {
    message: "goes_alone",
  });

const broadcastName = z.string().trim().min(1).max(80);
const broadcastMembers = z
  .array(objectId)
  .max(MAX_BROADCAST_MEMBERS, "too_many_members")
  .transform((ids) => [...new Set(ids)]);

/** A member named by phone, email or ID document, as in POST /messages. */
const broadcastCustomer = z.object({
  type: z.enum(["phone", "email", "govId"]),
  value: z.string().trim().min(1).max(320),
});
const broadcastCustomers = z.array(broadcastCustomer).max(MAX_BROADCAST_MEMBERS, "too_many_members");

export const createBroadcastListSchema = z.object({
  // Implied for an API token: it belongs to one account.
  accountId: objectId.optional(),
  name: broadcastName,
  conversationIds: broadcastMembers.default([]),
  customers: broadcastCustomers.optional(),
});

/** People to add to a list or take out of it, by their conversation with the account or who they are. */
export const broadcastMembersSchema = z
  .object({ conversationIds: broadcastMembers.default([]), customers: broadcastCustomers.default([]) })
  .refine((v) => v.conversationIds.length + v.customers.length > 0, {
    message: "conversationIds_or_customers_required",
  });

export const updateBroadcastListSchema = z
  .object({ name: broadcastName.optional(), conversationIds: broadcastMembers.optional() })
  .refine((v) => Object.keys(v).length > 0, { message: "nothing_to_update" });

/** People to look up by phone, email or ID document: a list imported from a spreadsheet. */
export const matchBroadcastMembersSchema = z.object({
  accountId: objectId.optional(),
  // A row of a spreadsheet may name one person in more than one way.
  customers: z.array(broadcastCustomer).min(1).max(MAX_BROADCAST_MEMBERS * 3, "too_many_members"),
});

export const listBroadcastListsQuerySchema = z.object({ accountId: objectId.optional() });

export const sendBroadcastSchema = z
  .object({
    text: messageText.optional(),
    attachments: z.array(attachment).max(10).optional(),
    stickerId: z.string().min(1).max(64).optional(),
    klipy: klipyPickSchema.optional(),
    // Each member's message gets it plus its conversation id, which must fit in a clientId (64).
    clientId: z.string().min(1).max(36),
  })
  .refine((v) => v.text || v.attachments?.length || v.stickerId || v.klipy, {
    message: "text_or_attachments_or_sticker_required",
  })
  .refine((v) => !(v.stickerId || v.klipy) || (!v.text && !v.attachments?.length), { message: "sticker_goes_alone" })
  .refine((v) => !(v.stickerId && v.klipy), { message: "goes_alone" });

export const markDeliveredSchema = z.object({
  conversationIds: z.array(objectId).min(1).max(100),
});

// The "v" flag is newer than our compile target, hence the constructor.
const oneEmoji = new RegExp("^\\p{RGI_Emoji}$", "v");
export const reactToMessageSchema = z.object({
  emoji: z.string().max(40).regex(oneEmoji, "not_an_emoji").nullable(),
});

export const listStickersQuerySchema = z.object({
  conversationId: objectId,
});

export const stickerPackSchema = z.object({
  name: z.string().trim().min(1).max(60),
});

export const uploadStickerQuerySchema = z.object({
  label: z.string().trim().min(1).max(60).default("Sticker"),
});

export const updateMessageStatusSchema = z.object({
  status: z.enum(["delivered", "read"]),
});

export const presignAttachmentSchema = z.object({
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  type: attachmentType,
  fileName: fileName.optional(),
  conversationId: objectId,
});

export const presignBroadcastAttachmentSchema = presignAttachmentSchema.omit({ conversationId: true });

const whatsappLoginId = z.string().min(1).max(100);
const phoneProof = z
  .strictObject({ phone: z.string().trim().min(1), code: z.string().trim().min(1) })
  .or(z.strictObject({ whatsappLoginId }));

export const clerkSignInSchema = phoneProof.or(z.strictObject({})).default({});

export const whatsappLoginStatusSchema = z.object({ id: whatsappLoginId });

/** What Atria sends for each message the line receives. */
export const atriaMessageSchema = z.object({
  contactid: z.string().regex(/^\+?\d{8,15}$/),
  text: z.string().max(10_000),
});

export const requestOtpSchema = z.object({
  channel: z.enum(["sms", "whatsapp"]),
  phone: z.string().trim().min(1),
  captchaToken: z.string().max(2048).optional(),
});

export const verifyOtpSchema = phoneProof;
export const changePhoneSchema = phoneProof;

/** The secret of a QR login: 32 random bytes in base64url. */
const qrSecret = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const qrLoginScanSchema = z.object({ secret: qrSecret, device: z.string().max(200) });
export const qrLoginStatusSchema = z.object({ secret: qrSecret });

export const oauthCallbackSchema = z.object({
  providerToken: z.string().min(1),
});

/** Longer values are cut, not refused: a link written by hand must still open the conversation. */
const cut = (max: number) =>
  z
    .string()
    .transform((value) => value.trim().slice(0, max))
    .optional()
    .transform((value) => value || undefined);

export const utmSchema = z.object({
  source: cut(MAX_UTM_LENGTH),
  medium: cut(MAX_UTM_LENGTH),
  campaign: cut(MAX_UTM_LENGTH),
  term: cut(MAX_UTM_LENGTH),
  content: cut(MAX_UTM_LENGTH),
});

export const startConversationSchema = z.object({
  accountId: objectId,
  visit: z
    .object({
      link: cut(100),
      text: cut(MAX_LINK_TEXT_LENGTH),
      utm: utmSchema.optional(),
    })
    .optional(),
});

/** `GET /link-visits`. The UTMs go by the names they have in links. */
export const listLinkVisitsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(LINK_VISITS_PAGE_SIZE).default(LINK_VISITS_PAGE_SIZE),
  before: objectId.optional(),
  accountId: objectId.optional(),
  conversationId: objectId.optional(),
  utm_source: z.string().trim().min(1).max(MAX_UTM_LENGTH).optional(),
  utm_medium: z.string().trim().min(1).max(MAX_UTM_LENGTH).optional(),
  utm_campaign: z.string().trim().min(1).max(MAX_UTM_LENGTH).optional(),
  utm_term: z.string().trim().min(1).max(MAX_UTM_LENGTH).optional(),
  utm_content: z.string().trim().min(1).max(MAX_UTM_LENGTH).optional(),
  since: z.coerce.date().optional(),
  until: z.coerce.date().optional(),
});

export const requestVerificationSchema = z.object({
  note: z.string().trim().max(2000).optional(),
});

export const organizationApprovalActionSchema = z.object({
  note: z.string().trim().max(2000).optional(),
});

const planLimit = z.number().int().positive().max(1_000_000_000).optional();

export const setPlanSchema = z.object({
  plan: z.enum(PLANS),
  limits: z
    .object({
      contactsPerMonth: planLimit,
      messagesPerDay: planLimit,
      broadcastMembers: z.number().int().positive().max(MAX_BROADCAST_MEMBERS).optional(),
    })
    .optional(),
});

export const registerDeviceSchema = z
  .object({
    platform: z.enum(["ios", "android", "web"]),
    token: z.string().trim().min(1).max(4096),
    keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }).optional(),
  })
  .refine((v) => v.platform !== "web" || (v.keys && isPushServiceUrl(v.token)), {
    message: "invalid_push_subscription",
  });

export const unregisterDeviceSchema = z.object({ token: z.string().trim().min(1).max(4096) });

export const ablyTokenSchema = z.object({ conversationId: objectId.nullable().optional() });

export const typingSchema = z.object({ kind: z.enum(["text", "audio"]) });

export const editMessageSchema = z.object({ text: messageText });

export const forwardMessageSchema = z.object({
  conversationIds: z
    .array(objectId)
    .min(1)
    .max(MAX_FORWARD_TARGETS)
    .transform((ids) => [...new Set(ids)]),
  // Each copy gets it plus its conversation id, which must fit in a clientId (64).
  clientId: z.string().min(1).max(36).optional(),
});

export const searchMessagesQuerySchema = z.object({ q: z.string().trim().min(2).max(100) });

export const conversationPreferencesSchema = z
  .object({
    pinned: z.boolean().optional(),
    archived: z.boolean().optional(),
    muted: z.boolean().optional(),
    unread: z.boolean().optional(),
    unreadFromMessageId: objectId.optional(),
  })
  .refine((v) => !(v.unreadFromMessageId && v.unread === false), { message: "unread_conflict" })
  .refine((v) => Object.values(v).some((value) => value !== undefined), { message: "nothing_to_update" });

const labelName = z.string().trim().min(1).max(40);
const labelColor = z.enum(LABEL_COLORS);

export const createLabelSchema = z.object({ accountId: objectId, name: labelName, color: labelColor });
export const updateLabelSchema = z
  .object({ name: labelName.optional(), color: labelColor.optional() })
  .refine((v) => Object.keys(v).length > 0, { message: "nothing_to_update" });
export const setConversationLabelsSchema = z.object({
  labelIds: z
    .array(objectId)
    .max(MAX_LABELS)
    .transform((ids) => [...new Set(ids)]),
});

const shortcut = z
  .string()
  .trim()
  .toLowerCase()
  .regex(QUICK_REPLY_SHORTCUT, "invalid_shortcut");
export const createQuickReplySchema = z.object({ accountId: objectId, shortcut, text: messageText });
export const updateQuickReplySchema = z
  .object({ shortcut: shortcut.optional(), text: messageText.optional() })
  .refine((v) => Object.keys(v).length > 0, { message: "nothing_to_update" });

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid_time");
const autoReplyText = z.string().trim().max(1000);
export const updateAutoRepliesSchema = z
  .object({
    greeting: z.object({ enabled: z.boolean(), text: autoReplyText }).optional(),
    away: z.object({ enabled: z.boolean(), text: autoReplyText }).optional(),
    hours: z
      .array(
        z
          .object({ day: z.number().int().min(0).max(6), from: clock, to: clock })
          .refine((h) => h.from < h.to, { message: "invalid_hours" }),
      )
      .max(MAX_BUSINESS_HOURS)
      .optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "nothing_to_update" })
  .refine((v) => !v.greeting?.enabled || v.greeting.text, { message: "text_required", path: ["greeting"] })
  .refine((v) => !v.away?.enabled || v.away.text, { message: "text_required", path: ["away"] });

export const createNoteSchema = z.object({
  text: z.string().trim().min(1).max(4096),
  mentions: z.array(objectId).max(20).optional(),
});

export const setDisappearingSchema = z.object({ afterMs: z.number().int().positive().nullable() });

export const scheduleMessageSchema = z.object({
  text: messageText,
  sendAt: z.string().datetime({ offset: true }),
});

export const accountFilterQuerySchema = z.object({ accountId: objectId.optional() });

export const customerPrivacySchema = z
  .object({ showLastSeen: z.boolean().optional(), sendReadReceipts: z.boolean().optional() })
  .refine((v) => Object.values(v).some((value) => value !== undefined), { message: "nothing_to_update" });

export const conversationMediaQuerySchema = z.object({
  kind: z.enum(["media", "documents", "links"]),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  before: objectId.optional(),
});

export const listMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: objectId.optional(),
  /** With `before`: everything back to this message (and a little more), however many there are. */
  until: objectId.optional(),
});

/** The `nextCursor` of an inbox page: `<ISO date>_<conversation id>`, or a date alone as it used to be. */
export const conversationCursor = z
  .string()
  .max(60)
  .refine((value) => {
    const [at, id, ...rest] = value.split("_");
    return !rest.length && z.string().datetime().safeParse(at).success && (id === undefined || objectId.safeParse(id).success);
  }, "invalid_cursor");

export const listConversationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: conversationCursor.optional(),
  accountId: objectId.optional(),
  organizationId: objectId.optional(),
  q: z.string().trim().min(2).max(100).optional(),
  /** Staff only: the conversations with this label. */
  labelId: objectId.optional(),
  /** Staff only: the contact with this identifier of the account's own (exact). */
  externalId: externalId.optional(),
  archived: z.enum(["true"]).optional(),
  /** Customers only: the message requests waiting for them, or the accounts they blocked. */
  requests: z.enum(["true"]).optional(),
  blocked: z.enum(["true"]).optional(),
});

export const reportConversationSchema = z.object({
  reason: z.enum(["spam", "scam", "offensive", "other"]),
  note: z.string().trim().max(1000).optional(),
  block: z.boolean(),
});

export const reviewReportSchema = z.object({
  status: z.enum(["dismissed", "actioned"]),
});

const webhookEvents = z
  .array(
    z.enum([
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
    ]),
  )
  .min(1)
  .transform((events) => [...new Set(events)]);

export const createWebhookSchema = z.object({
  url: z.string().trim().max(500),
  events: webhookEvents,
});

export const updateWebhookSchema = z.object({
  url: z.string().trim().max(500).optional(),
  events: webhookEvents.optional(),
  enabled: z.boolean().optional(),
});

export const updateConversationSchema = z
  .object({
    customerName: customerName.nullable().optional(),
    externalId: externalId.nullable().optional(),
  })
  .refine((v) => v.customerName !== undefined || v.externalId !== undefined, { message: "nothing_to_update" });

export const attachmentUrlQuerySchema = z.object({
  conversationId: objectId,
  s3Key: z.string().min(1),
});
