import type {
  Attachment,
  AttachmentType,
  PresignAttachmentResponse,
  PresignAvatarResponse,
} from "@messages/shared-types";
import { apiFetch } from "./api";

export function attachmentTypeFor(file: File): AttachmentType | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return null;
}

/** Size and length of a picture, video or audio, as far as this browser can read them. */
async function measure(file: File, type: AttachmentType): Promise<Pick<Attachment, "width" | "height" | "durationMs">> {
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

/** Presigns, uploads straight to S3, and returns the attachment metadata to send with a message. */
export async function uploadAttachment(
  file: File,
  conversationId: string,
  token: string | null,
): Promise<Attachment> {
  const type = attachmentTypeFor(file);
  if (!type) throw new Error(`Unsupported file type: ${file.type || "unknown"}`);

  const [measures, presign] = await Promise.all([
    measure(file, type),
    apiFetch<PresignAttachmentResponse>("/attachments/presign", token, {
      method: "POST",
      body: JSON.stringify({ mimeType: file.type, sizeBytes: file.size, type, conversationId }),
    }),
  ]);
  const put = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!put.ok) throw new Error(`Upload failed: ${put.status}`);

  return { type, s3Key: presign.s3Key, mimeType: file.type, sizeBytes: file.size, ...measures };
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
