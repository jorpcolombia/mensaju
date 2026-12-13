import type { AttachmentType } from "./models.js";

const ATTACHMENT_NAMES: Record<AttachmentType, [icon: string, one: string, many: string]> = {
  image: ["📷", "Foto", "fotos"],
  video: ["🎥", "Video", "videos"],
  audio: ["🎵", "Audio", "audios"],
};

/** One line that stands for a message in inboxes, notifications and quotes. */
export function messagePreview(message: {
  text?: string;
  attachments: readonly { type: AttachmentType }[];
  sticker?: { label: string };
}): string {
  if (message.text) return message.text.slice(0, 140);
  if (message.sticker) return `Sticker: ${message.sticker.label}`;
  const { attachments } = message;
  const first = attachments[0];
  if (!first) return "Mensaje";
  if (attachments.some((a) => a.type !== first.type)) return `📎 ${attachments.length} archivos`;
  const [icon, one, many] = ATTACHMENT_NAMES[first.type];
  return attachments.length === 1 ? `${icon} ${one}` : `${icon} ${attachments.length} ${many}`;
}
