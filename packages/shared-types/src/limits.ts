import type { AttachmentType } from "./models.js";

export const MAX_ATTACHMENT_BYTES: Record<AttachmentType, number> = {
  image: 15 * 1024 * 1024,
  video: 100 * 1024 * 1024,
  audio: 25 * 1024 * 1024,
  document: 100 * 1024 * 1024,
};

/** How long after sending it a message can be changed, and taken back for everyone. */
export const EDIT_WINDOW_MS = 15 * 60 * 1000;
export const DELETE_WINDOW_MS = 48 * 60 * 60 * 1000;

export const MAX_PINNED_CONVERSATIONS = 5;
export const MAX_FORWARD_TARGETS = 5;

/** Files that can be sent as documents. Programs and web pages are left out on purpose. */
export const DOCUMENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  rtf: "application/rtf",
  txt: "text/plain",
  csv: "text/csv",
  ics: "text/calendar",
  vcf: "text/vcard",
  zip: "application/zip",
  heic: "image/heic",
  heif: "image/heif",
};

/** The MIME type to send a document as, by its name; null when it can't be sent. */
export function documentMimeType(fileName: string): string | null {
  const extension = fileName.split(".").pop()!.toLowerCase();
  return Object.hasOwn(DOCUMENT_TYPES, extension) ? DOCUMENT_TYPES[extension]! : null;
}

/**
 * The most people one broadcast list can have in any plan (each plan has its own `broadcastMembers`):
 * a broadcast is sent while its sender waits. Also the limit of an Enterprise plan that sets none.
 */
export const MAX_BROADCAST_MEMBERS = 1000;
/** Lists one account may keep. */
export const MAX_BROADCAST_LISTS = 50;

/** Messages a team may send to someone who has not accepted its request yet. */
export const MAX_REQUEST_MESSAGES = 3;
/**
 * Different accounts that may start a message request with one person (phone or email) a day, in
 * Colombian time. Messages in conversations that already exist don't count.
 */
export const MAX_DAILY_REQUESTS_PER_CUSTOMER = 2;

/**
 * Messages an unverified organization or personal account may send an hour. The API applies it in
 * services/api/src/lib/rateLimit.ts (UNAPPROVED_LIMIT), which must keep the same number.
 */
export const MAX_UNVERIFIED_MESSAGES_PER_HOUR = 20;

/** Webhooks one account may have. */
export const MAX_WEBHOOKS_PER_ACCOUNT = 5;

/** Quick replies one account may keep, and how their shortcuts look. */
export const MAX_QUICK_REPLIES = 100;
export const QUICK_REPLY_SHORTCUT = /^[a-z0-9_-]{1,30}$/;

/** Labels one account may keep, and the colors they come in. */
export const MAX_LABELS = 20;
export const LABEL_COLORS = ["gray", "red", "orange", "yellow", "green", "blue", "purple", "pink"] as const;

/** A greeting goes out again after this long without a word in the conversation. */
export const GREETING_AFTER_MS = 14 * 24 * 60 * 60 * 1000;
/** An away message goes out at most this often in one conversation. */
export const AWAY_EVERY_MS = 12 * 60 * 60 * 1000;
/** Stretches of business hours an account may set in a week. */
export const MAX_BUSINESS_HOURS = 21;

/** Buttons under one message, options in one list, and how long their titles may be (as WhatsApp). */
export const MAX_BUTTONS = 3;
export const MAX_LIST_OPTIONS = 10;
export const MAX_OPTION_TITLE = 24;
/** Options a poll may offer. */
export const MIN_POLL_OPTIONS = 2;
export const MAX_POLL_OPTIONS = 12;

/** How far ahead a message may be scheduled, and how many may wait in one conversation. */
export const MIN_SCHEDULE_AHEAD_MS = 60 * 1000;
export const MAX_SCHEDULE_AHEAD_MS = 90 * 24 * 60 * 60 * 1000;
export const MAX_SCHEDULED_PER_CONVERSATION = 20;

/** A conversation's notes come in pages of this many. */
export const NOTES_PAGE_SIZE = 50;

/** The times disappearing messages can be set to, as WhatsApp: 24 hours, 7 days, 90 days. */
export const DISAPPEAR_AFTER_MS = [24 * 60 * 60 * 1000, 7 * 24 * 60 * 60 * 1000, 90 * 24 * 60 * 60 * 1000] as const;
/** How long the link to open a view-once photo lasts, and its file after it is opened. */
export const VIEW_ONCE_OPEN_SECONDS = 5 * 60;
