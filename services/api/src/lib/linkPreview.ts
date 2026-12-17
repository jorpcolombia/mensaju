import { Conversation, Message, type MessageDoc } from "@messages/db";
import sharp from "sharp";
import { conversationChannelName, publish } from "./ably.js";
import { toMessageDto } from "./dto.js";
import { webhookMessage } from "./messageDelivery.js";
import { emitWebhookEvent } from "./webhooks.js";
import { fetchPublic } from "./webhookTransport.js";

// A link in a message shows as a card with the page's title, description and picture, as in
// WhatsApp. The server reads the page once, in the background, so neither side's browser tells the
// site who is reading; the picture is kept inside the message, shrunk, so it needs no link of its own.

const PAGE_BYTES = 512 * 1024;
const IMAGE_BYTES = 3 * 1024 * 1024;
const THUMBNAIL_PIXELS = 200;

/** The first web address in a text, as the web app shows it as a link. */
export function firstLink(text: string | undefined): string | null {
  const found = text?.match(/(?:https?:\/\/|www\.)[^\s<>"]+/i)?.[0];
  if (!found) return null;
  // What closes the sentence is not part of the address.
  const address = found.replace(/[.,;:!?)\]}'»”*_~]+$/, "");
  const url = /^http/i.test(address) ? address : `https://${address}`;
  try {
    return new URL(url).toString();
  } catch {
    return null;
  }
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (all, name: string) => ENTITIES[name.toLowerCase()] ?? all)
    .replace(/\s+/g, " ")
    .trim();
}

export interface PageSummary {
  title?: string;
  description?: string;
  siteName?: string;
  image?: string;
}

/** What a page says about itself in its <head>: Open Graph first, then Twitter's and plain HTML. */
export function summarizePage(html: string, pageUrl: string): PageSummary {
  const end = html.search(/<\/head>/i);
  const head = end >= 0 ? html.slice(0, end) : html;
  const meta = new Map<string, string>();
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    const key = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const value = content?.[1] ?? content?.[2];
    if (key && value && !meta.has(key)) meta.set(key, decode(value));
  }
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];
  const pick = (...keys: string[]) => keys.map((k) => meta.get(k)).find(Boolean);
  const image = pick("og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src");
  let imageUrl: string | undefined;
  try {
    imageUrl = image ? new URL(image, pageUrl).toString() : undefined;
  } catch {
    imageUrl = undefined;
  }
  return {
    title: (pick("og:title", "twitter:title") ?? (titleTag ? decode(titleTag) : undefined))?.slice(0, 200) || undefined,
    description: pick("og:description", "twitter:description", "description")?.slice(0, 300),
    siteName: pick("og:site_name")?.slice(0, 100),
    image: imageUrl,
  };
}

/** A small picture, kept inside the message as a data: address. */
async function thumbnail(imageUrl: string): Promise<string | undefined> {
  const picture = await fetchPublic(imageUrl, { maxBytes: IMAGE_BYTES, accept: "image/*" });
  if (!picture || picture.statusCode !== 200 || !picture.contentType.startsWith("image/")) return undefined;
  if (picture.body.length >= IMAGE_BYTES) return undefined;
  try {
    const small = await sharp(picture.body, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(THUMBNAIL_PIXELS, THUMBNAIL_PIXELS, { fit: "cover" })
      .webp({ quality: 60 })
      .toBuffer();
    return `data:image/webp;base64,${small.toString("base64")}`;
  } catch {
    return undefined;
  }
}

/** Reads the page a message links to and adds its card to the message. Never throws: a page that won't answer is no reason to try again. */
export async function addLinkPreview(messageId: string): Promise<void> {
  const message = await Message.findById(messageId);
  if (!message || message.deletedAt) return;
  const url = firstLink(message.text);
  if (!url || message.linkPreview?.url === url) return;

  let preview: MessageDoc["linkPreview"];
  try {
    const page = await fetchPublic(url, { maxBytes: PAGE_BYTES, accept: "text/html,application/xhtml+xml" });
    if (!page || page.statusCode !== 200 || !/html/i.test(page.contentType)) return;
    const summary = summarizePage(page.body.toString("utf8"), page.url);
    if (!summary.title && !summary.description) return;
    preview = {
      url,
      title: summary.title,
      description: summary.description,
      siteName: summary.siteName ?? new URL(page.url).hostname.replace(/^www\./, ""),
      thumbnail: summary.image ? await thumbnail(summary.image) : undefined,
    };
  } catch {
    return;
  }

  // Only if the text still has that link: it may have been edited or deleted meanwhile.
  const updated = await Message.findOneAndUpdate(
    { _id: message._id, text: message.text, deletedAt: { $exists: false } },
    { $set: { linkPreview: preview } },
    { new: true },
  );
  if (!updated) return;
  const conversation = await Conversation.findById(updated.conversationId).select("_id accountId customerId");
  if (!conversation) return;
  await Promise.allSettled([
    publish(conversationChannelName(String(conversation._id)), "message.updated", toMessageDto(updated)),
    emitWebhookEvent(conversation.accountId, "message.updated", webhookMessage(conversation, updated)),
  ]);
}
