import {
  documentMimeType,
  type Attachment,
  type AttachmentType,
  type PresignAttachmentRequest,
  type PresignAttachmentResponse,
  type PresignBroadcastAttachmentRequest,
  type PresignAvatarResponse,
} from "@messages/shared-types";
import { apiFetch } from "./api";

/** Pictures every browser can show. The rest are converted here or go as documents. */
const PICTURES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

/** How a file would be sent; null when it can't be. */
export function attachmentTypeFor(file: File): AttachmentType | null {
  if (PICTURES.includes(file.type)) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return documentMimeType(file.name) ? "document" : null;
}

const MAX_SIDE = 2048;
const LIGHT_BYTES = 500 * 1024;

/**
 * Makes photos lighter before they are sent. It also leaves out what cameras write inside them,
 * such as the place they were taken in. Other files come back as they are.
 */
export async function preparePhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || ["image/gif", "image/svg+xml"].includes(file.type)) return file;
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file);
  } catch {
    // This browser can't read it (e.g. an iPhone's HEIC): it goes as a document.
    return file;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const isPhoto = file.type !== "image/png" && file.type !== "image/webp";
  if (!isPhoto && scale === 1 && file.size <= LIGHT_BYTES) return file;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency, which would come out black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob || (!isPhoto && blob.size > file.size)) return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

/** Size and length of a picture, video or audio, as far as this browser can read them. */
async function measure(file: File, type: AttachmentType): Promise<Pick<Attachment, "width" | "height" | "durationMs">> {
  if (type === "document") return {};
  const url = URL.createObjectURL(file);
  const media = type === "image" ? new Image() : document.createElement(type);
  try {
    await new Promise((resolve, reject) => {
      media.addEventListener(type === "image" ? "load" : "loadedmetadata", resolve);
      media.addEventListener("error", reject);
      setTimeout(reject, 5000);
      media.src = url;
    });
  } catch {
    // Only used to lay the thread out; the file is sent all the same.
    return {};
  } finally {
    URL.revokeObjectURL(url);
  }
  const positive = (n: number) => (Number.isFinite(n) && n >= 1 ? Math.round(n) : undefined);
  if (media instanceof HTMLImageElement) {
    return { width: positive(media.naturalWidth), height: positive(media.naturalHeight) };
  }
  return {
    durationMs: positive(media.duration * 1000),
    ...(media instanceof HTMLVideoElement
      ? { width: positive(media.videoWidth), height: positive(media.videoHeight) }
      : {}),
  };
}

/** `fetch` can't tell how much has been sent. */
function put(url: string, file: File, mimeType: string, signal: AbortSignal, onProgress: (sent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", mimeType);
    request.upload.onprogress = (e) => onProgress(e.loaded);
    request.onload = () =>
      request.status < 300 ? resolve() : reject(new Error(`Upload failed: ${request.status}`));
    request.onerror = () => reject(new Error("Failed to fetch"));
    request.onabort = () => reject(new Error("Upload cancelled"));
    signal.addEventListener("abort", () => request.abort());
    request.send(file);
  });
}

export interface VoiceInfo {
  durationMs: number;
  waveform: number[];
}

/** Where a file goes: a conversation, or a broadcast list, whose members each get a copy. */
export type UploadTarget = { conversationId: string } | { broadcastListId: string };

/** Presigns, uploads straight to S3, and returns the attachment metadata to send with a message. */
export async function uploadAttachment(
  file: File,
  target: UploadTarget,
  token: string | null,
  { voice, signal, onProgress }: { voice?: VoiceInfo; signal: AbortSignal; onProgress: (sent: number) => void },
): Promise<Attachment> {
  const type = attachmentTypeFor(file);
  if (!type) throw new Error(`Unsupported file type: ${file.type || "unknown"}`);
  const isDocument = type === "document";
  const described = {
    type,
    mimeType: isDocument ? documentMimeType(file.name)! : file.type,
    sizeBytes: file.size,
    fileName: isDocument ? file.name.slice(-255) : undefined,
  };
  const [path, body]: [string, PresignAttachmentRequest | PresignBroadcastAttachmentRequest] =
    "broadcastListId" in target
      ? [`/broadcast-lists/${target.broadcastListId}/attachments/presign`, described]
      : ["/attachments/presign", { ...described, conversationId: target.conversationId }];
  const [measures, presign] = await Promise.all([
    voice ?? measure(file, type),
    apiFetch<PresignAttachmentResponse>(path, token, { method: "POST", body: JSON.stringify(body), signal }),
  ]);
  await put(presign.uploadUrl, file, described.mimeType, signal, onProgress);
  return { ...described, s3Key: presign.s3Key, ...measures };
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export function assertPhoto(file: File): void {
  if (!file.type.startsWith("image/")) throw new Error("The photo must be an image.");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("avatar_too_large");
}

/**
 * Uploads a profile photo and returns the S3 key to save with PATCH on the same `ownerPath`
 * (`/accounts/:id` or `/organizations/:id`).
 */
export async function uploadAvatar(
  file: File,
  ownerPath: string,
  token: string | null,
): Promise<string> {
  assertPhoto(file);
  const presign = await apiFetch<PresignAvatarResponse>(
    `${ownerPath}/avatar/presign`,
    token,
    { method: "POST", body: JSON.stringify({ mimeType: file.type, sizeBytes: file.size }) },
  );
  const put = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!put.ok) throw new Error(`Upload failed: ${put.status}`);
  return presign.s3Key;
}
