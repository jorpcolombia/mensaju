import type { AttachmentType } from "./models.js";

const ATTACHMENT_NAMES: Record<AttachmentType, [icon: string, one: string, many: string]> = {
  image: ["📷", "Foto", "fotos"],
  video: ["🎥", "Video", "videos"],
  audio: ["🎵", "Audio", "audios"],
  document: ["📄", "Documento", "documentos"],
};

/** One line that stands for a message in inboxes, notifications and quotes. */
export function messagePreview(message: {
  text?: string;
  attachments: readonly { type: AttachmentType; fileName?: string; waveform?: readonly number[] }[];
  sticker?: { label: string };
  deletedAt?: unknown;
}): string {
  if (message.deletedAt) return "🚫 Mensaje eliminado";
  if (message.text) return message.text.slice(0, 140);
  if (message.sticker) return `Sticker: ${message.sticker.label}`;
  const { attachments } = message;
  const first = attachments[0];
  if (!first) return "Mensaje";
  if (attachments.some((a) => a.type !== first.type)) return `📎 ${attachments.length} archivos`;
  if (attachments.length === 1) {
    if (first.waveform?.length) return "🎤 Mensaje de voz";
    if (first.type === "document" && first.fileName) return `📄 ${first.fileName}`;
  }
  const [icon, one, many] = ATTACHMENT_NAMES[first.type];
  return attachments.length === 1 ? `${icon} ${one}` : `${icon} ${attachments.length} ${many}`;
}
