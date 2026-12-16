import {
  documentMimeType,
  MAX_ATTACHMENT_BYTES,
  type Attachment,
  type AttachmentType,
} from "@messages/shared-types";

export function isWithinLimit(type: AttachmentType, sizeBytes: number): boolean {
  return sizeBytes > 0 && sizeBytes <= MAX_ATTACHMENT_BYTES[type];
}

/** A document is recognised by its name, since browsers disagree on MIME types; the rest, by MIME type. */
export function matchesType({ type, mimeType, fileName }: Pick<Attachment, "type" | "mimeType" | "fileName">): boolean {
  if (type === "document") return Boolean(fileName) && documentMimeType(fileName!) === mimeType;
  return mimeType.startsWith(`${type}/`);
}

export function attachmentKeyPrefix(accountId: string, conversationId: string): string {
  return `accounts/${accountId}/conversations/${conversationId}/`;
}

/** Where a broadcast's files wait, before each member gets a copy in their own conversation. */
export function broadcastKeyPrefix(accountId: string, listId: string): string {
  return `accounts/${accountId}/broadcasts/${listId}/`;
}

export type AttachmentProblem =
  | "attachment_key_mismatch"
  | "attachment_type_mismatch"
  | "attachment_too_large";

/**
 * Checks the client-declared attachment metadata for internal consistency:
 * the S3 key must live under this conversation's prefix (so a client can't
 * attach another tenant's object), the MIME type must match the declared
 * media type, and the declared size must be within the per-type limit.
 */
export function findAttachmentProblem(
  attachment: Pick<Attachment, "type" | "s3Key" | "mimeType" | "sizeBytes" | "fileName">,
  accountId: string,
  conversationId: string,
): AttachmentProblem | null {
  return findAttachmentProblemIn(attachment, attachmentKeyPrefix(accountId, conversationId));
}

/** The same, for a file that must live under `prefix`. */
export function findAttachmentProblemIn(
  attachment: Pick<Attachment, "type" | "s3Key" | "mimeType" | "sizeBytes" | "fileName">,
  prefix: string,
): AttachmentProblem | null {
  if (!attachment.s3Key.startsWith(prefix) || attachment.s3Key.includes("..")) {
    return "attachment_key_mismatch";
  }
  if (!matchesType(attachment)) {
    return "attachment_type_mismatch";
  }
  if (!isWithinLimit(attachment.type, attachment.sizeBytes)) {
    return "attachment_too_large";
  }
  return null;
}
