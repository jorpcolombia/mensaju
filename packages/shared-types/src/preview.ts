import { DEFAULT_LANGUAGE, type Language } from "./languages.js";
import type { AttachmentType } from "./models.js";

interface Texts {
  deleted: string;
  sticker: string;
  location: string;
  message: string;
  voice: string;
  files: string;
  names: Record<AttachmentType, [one: string, many: string]>;
}

const ICONS: Record<AttachmentType, string> = { image: "📷", video: "🎥", audio: "🎵", document: "📄" };
const TEXTS: Record<Language, Texts> = {
  es: {
    deleted: "Mensaje eliminado",
    sticker: "Sticker",
    location: "Ubicación",
    message: "Mensaje",
    voice: "Mensaje de voz",
    files: "archivos",
    names: {
      image: ["Foto", "fotos"],
      video: ["Video", "videos"],
      audio: ["Audio", "audios"],
      document: ["Documento", "documentos"],
    },
  },
  en: {
    deleted: "Message deleted",
    sticker: "Sticker",
    location: "Location",
    message: "Message",
    voice: "Voice message",
    files: "files",
    names: {
      image: ["Photo", "photos"],
      video: ["Video", "videos"],
      audio: ["Audio", "audio files"],
      document: ["Document", "documents"],
    },
  },
  pt: {
    deleted: "Mensagem apagada",
    sticker: "Figurinha",
    location: "Localização",
    message: "Mensagem",
    voice: "Mensagem de voz",
    files: "arquivos",
    names: {
      image: ["Foto", "fotos"],
      video: ["Vídeo", "vídeos"],
      audio: ["Áudio", "áudios"],
      document: ["Documento", "documentos"],
    },
  },
};

/**
 * One line that stands for a message in inboxes, notifications and quotes. What is stored and sent
 * in events is always in Spanish: show it through `translatePreview`.
 */
export function messagePreview(
  message: {
    text?: string;
    attachments: readonly { type: AttachmentType; fileName?: string; waveform?: readonly number[] }[];
    sticker?: { label: string; gif?: boolean };
    location?: { name?: string };
    contact?: { name: string };
    poll?: { question: string };
    deletedAt?: unknown;
  },
  language: Language = DEFAULT_LANGUAGE,
): string {
  const texts = TEXTS[language];
  if (message.deletedAt) return `🚫 ${texts.deleted}`;
  if (message.text) return message.text.slice(0, 140);
  if (message.sticker?.gif) return message.sticker.label === "GIF" ? "GIF" : `GIF: ${message.sticker.label}`;
  if (message.sticker) return `${texts.sticker}: ${message.sticker.label}`;
  if (message.location) return `📍 ${message.location.name ?? texts.location}`;
  if (message.contact) return `👤 ${message.contact.name}`;
  if (message.poll) return `📊 ${message.poll.question.slice(0, 140)}`;
  const { attachments } = message;
  const first = attachments[0];
  if (!first) return texts.message;
  if (attachments.some((a) => a.type !== first.type)) return `📎 ${attachments.length} ${texts.files}`;
  if (attachments.length === 1) {
    if (first.waveform?.length) return `🎤 ${texts.voice}`;
    if (first.type === "document" && first.fileName) return `📄 ${first.fileName}`;
  }
  const [one, many] = texts.names[first.type];
  return `${ICONS[first.type]} ${attachments.length === 1 ? one : `${attachments.length} ${many}`}`;
}

/** The Spanish words of a stored preview and, in the same place, those of another language. */
function words(language: Language): string[] {
  const { deleted, message, voice, files, location, names } = TEXTS[language];
  return [deleted, message, voice, files, location, ...Object.values(names).flat()];
}

/** A stored preview in another language. What someone wrote stays as it is. */
export function translatePreview(preview: string, language: Language): string {
  if (language === DEFAULT_LANGUAGE) return preview;
  if (preview === TEXTS.es.message) return TEXTS[language].message;
  const sticker = `${TEXTS.es.sticker}: `;
  if (preview.startsWith(sticker)) return `${TEXTS[language].sticker}: ${preview.slice(sticker.length)}`;
  const [, start, word] = /^((?:🚫|📎|🎤|📷|🎥|🎵|📄|📍) (?:\d+ )?)(.+)$/u.exec(preview) ?? [];
  const at = word ? words("es").indexOf(word) : -1;
  return at < 0 ? preview : start + words(language)[at]!;
}
