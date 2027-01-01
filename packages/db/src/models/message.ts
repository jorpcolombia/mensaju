import { Schema, model, Types } from "mongoose";

export type AttachmentType = "image" | "video" | "audio" | "document";
export type MessageSenderType = "agent" | "customer";
export type MessageStatus = "sent" | "delivered" | "read";

export interface AttachmentDoc {
  type: AttachmentType;
  s3Key: string;
  mimeType: string;
  sizeBytes: number;
  durationMs?: number;
  width?: number;
  height?: number;
  fileName?: string;
  waveform?: number[];
  /** What is said in a voice note, written by the server after it was sent. */
  transcript?: string;
}

/** The message being answered, copied so the quote survives without a lookup. */
export interface MessageReplyDoc {
  messageId: Types.ObjectId;
  senderType: MessageSenderType;
  preview: string;
}

export interface MessageStickerDoc {
  /** A Sticker id, the fixed id of one that ships with the app, or `klipy:<slug>`. */
  stickerId: string;
  label: string;
  animated: boolean;
  /** From KLIPY: its file address, as KLIPY gave it to the sender's app (no copy is kept). */
  provider?: "klipy";
  url?: string;
  /** A KLIPY GIF rather than a sticker. */
  gif?: boolean;
  width?: number;
  height?: number;
}

export interface MessageLocationDoc {
  latitude: number;
  longitude: number;
  /** What the place is called, e.g. "Oficina Chapinero". */
  name?: string;
  address?: string;
}

/** A person's card, as WhatsApp's vCards. */
export interface MessageContactDoc {
  name: string;
  phones: string[];
  emails: string[];
}

/** The card of the first link in the text, read by the server after the message was sent. */
export interface LinkPreviewDoc {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  /** A small picture as a data: address. */
  thumbnail?: string;
}

export interface InteractiveOptionDoc {
  id: string;
  title: string;
  description?: string;
}

/** Buttons (up to 3) or a list (up to 10) the team offers under its text; the customer taps one. */
export interface MessageInteractiveDoc {
  type: "buttons" | "list";
  options: InteractiveOptionDoc[];
  /** What the button that opens a list says. */
  button?: string;
}

/** On the customer's answer: which option of which message they tapped. */
export interface InteractiveReplyDoc {
  messageId: Types.ObjectId;
  optionId: string;
}

export interface MessagePollDoc {
  question: string;
  options: { id: string; text: string }[];
  multiple: boolean;
  /** What each side chose: the whole team votes as the account. */
  votes?: Partial<Record<MessageSenderType, string[]>>;
}

export interface MessageDoc {
  conversationId: Types.ObjectId;
  // Denormalized from the conversation.
  accountId: Types.ObjectId;
  senderType: MessageSenderType;
  /** A user id, an API token id (when viaApiToken), or a customer id. */
  senderId: Types.ObjectId;
  viaApiToken: boolean;
  text?: string;
  attachments: AttachmentDoc[];
  sticker?: MessageStickerDoc;
  replyTo?: MessageReplyDoc;
  linkPreview?: LinkPreviewDoc;
  /** Travels alone, like a sticker. */
  location?: MessageLocationDoc;
  /** Travels alone, like a sticker. */
  contact?: MessageContactDoc;
  /** Goes under the text: only the team sends it. */
  interactive?: MessageInteractiveDoc;
  interactiveReply?: InteractiveReplyDoc;
  /** Travels alone, like a sticker. */
  poll?: MessagePollDoc;
  /** One emoji per side: the whole team speaks as the account. */
  reactions?: Partial<Record<MessageSenderType, string>>;
  /** Chosen by the sender so that retrying a send never duplicates it. */
  clientId?: string;
  status: MessageStatus;
  deliveredAt?: Date;
  readAt?: Date;
  /** Read by a customer who hides read receipts: the team is shown "delivered". */
  receiptHidden?: boolean;
  forwarded?: boolean;
  /** Sent while the conversation's disappearing messages were on: removed at this moment. */
  expiresAt?: Date;
  /** A single photo or video the recipient can open once. */
  viewOnce?: boolean;
  /** When the recipient opened it; its file is gone soon after. */
  viewedAt?: Date;
  /** Written by the account on its own: a greeting or away message. */
  automated?: boolean;
  editedAt?: Date;
  /** Taken back by its sender: the content is gone, only the place it had remains. */
  deletedAt?: Date;
  createdAt: Date;
}

const attachmentSchema = new Schema<AttachmentDoc>(
  {
    type: { type: String, enum: ["image", "video", "audio", "document"], required: true },
    s3Key: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    durationMs: { type: Number },
    width: { type: Number },
    height: { type: Number },
    fileName: { type: String },
    waveform: { type: [Number], default: undefined },
    transcript: { type: String },
  },
  { _id: false },
);

const stickerSchema = new Schema<MessageStickerDoc>(
  {
    stickerId: { type: String, required: true },
    label: { type: String, required: true },
    animated: { type: Boolean, default: false },
    provider: { type: String, enum: ["klipy"] },
    url: { type: String },
    gif: { type: Boolean },
    width: { type: Number },
    height: { type: Number },
  },
  { _id: false },
);

const replySchema = new Schema<MessageReplyDoc>(
  {
    messageId: { type: Schema.Types.ObjectId, ref: "Message", required: true },
    senderType: { type: String, enum: ["agent", "customer"], required: true },
    preview: { type: String, required: true },
  },
  { _id: false },
);

const locationSchema = new Schema<MessageLocationDoc>(
  {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    name: { type: String },
    address: { type: String },
  },
  { _id: false },
);

const contactSchema = new Schema<MessageContactDoc>(
  {
    name: { type: String, required: true },
    phones: { type: [String], default: [] },
    emails: { type: [String], default: [] },
  },
  { _id: false },
);

const linkPreviewSchema = new Schema<LinkPreviewDoc>(
  {
    url: { type: String, required: true },
    title: { type: String },
    description: { type: String },
    siteName: { type: String },
    thumbnail: { type: String },
  },
  { _id: false },
);

const reactionsSchema = new Schema({ agent: { type: String }, customer: { type: String } }, { _id: false });

const messageSchema = new Schema<MessageDoc>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    accountId: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    senderType: { type: String, enum: ["agent", "customer"], required: true },
    senderId: { type: Schema.Types.ObjectId, required: true },
    viaApiToken: { type: Boolean, default: false },
    text: { type: String },
    attachments: { type: [attachmentSchema], default: [] },
    sticker: { type: stickerSchema },
    replyTo: { type: replySchema },
    linkPreview: { type: linkPreviewSchema },
    location: { type: locationSchema },
    contact: { type: contactSchema },
    interactive: {
      type: new Schema<MessageInteractiveDoc>(
        {
          type: { type: String, enum: ["buttons", "list"], required: true },
          options: [new Schema<InteractiveOptionDoc>({ id: String, title: String, description: String }, { _id: false })],
          button: { type: String },
        },
        { _id: false },
      ),
    },
    interactiveReply: {
      type: new Schema<InteractiveReplyDoc>(
        { messageId: { type: Schema.Types.ObjectId, ref: "Message" }, optionId: String },
        { _id: false },
      ),
    },
    poll: {
      type: new Schema<MessagePollDoc>(
        {
          question: { type: String, required: true },
          options: [new Schema({ id: String, text: String }, { _id: false })],
          multiple: { type: Boolean, default: false },
          votes: { agent: { type: [String], default: undefined }, customer: { type: [String], default: undefined } },
        },
        { _id: false },
      ),
    },
    reactions: { type: reactionsSchema },
    clientId: { type: String },
    automated: { type: Boolean },
    expiresAt: { type: Date },
    viewOnce: { type: Boolean },
    viewedAt: { type: Date },
    status: { type: String, enum: ["sent", "delivered", "read"], default: "sent" },
    deliveredAt: { type: Date },
    readAt: { type: Date },
    receiptHidden: { type: Boolean },
    forwarded: { type: Boolean },
    editedAt: { type: Date },
    deletedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Serves a thread page by page, newest first.
messageSchema.index({ conversationId: 1, _id: -1 });
// A net under the job that removes disappearing messages with their files, in case it never ran.
messageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 });
// Serves unread-count aggregation per conversation.
messageSchema.index({ conversationId: 1, senderType: 1, status: 1 });
// Narrows the text search of an account's inbox, newest first.
messageSchema.index({ accountId: 1, createdAt: -1 });

messageSchema.index(
  { senderId: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $exists: true } } },
);

export const Message = model<MessageDoc>("Message", messageSchema);
