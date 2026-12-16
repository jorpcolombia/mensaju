import type { Request } from "express";
import type { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import {
  documentMimeType,
  type ApiAttachment,
  type ApiMessage,
  type Attachment,
  type AttachmentType,
  type Message,
} from "@messages/shared-types";
import { attachmentKeyPrefix, isWithinLimit, matchesType } from "./attachmentLimits.js";
import { loadAuthorizedConversation } from "./conversationAccess.js";
import { HttpError } from "./httpError.js";
import { headObject, putObjectStream } from "./s3.js";

/*
 * The API speaks of files, not of where they are kept: a token uploads the body of a request,
 * sends a message with the `fileId` it got back, and downloads files through this server. Keys,
 * buckets and signed links never reach it, nor the webhooks.
 */

/** The last part of a conversation file's key: with the conversation, it leads back to it. */
export function fileIdOf(s3Key: string): string {
  return s3Key.slice(s3Key.lastIndexOf("/") + 1);
}

/** Where the API downloads a file, relative to the site's origin. */
export function fileUrl(conversationId: string, fileId: string): string {
  return `/api/conversations/${conversationId}/files/${encodeURIComponent(fileId)}`;
}

export function fileKey(accountId: string, conversationId: string, fileId: string): string {
  return `${attachmentKeyPrefix(accountId, conversationId)}${fileId}`;
}

export function toApiMessage(message: Message): ApiMessage {
  return {
    ...message,
    attachments: message.attachments.map(({ s3Key, url: _url, ...rest }): ApiAttachment => {
      const fileId = fileIdOf(s3Key);
      return { ...rest, fileId, url: fileUrl(message.conversationId, fileId) };
    }),
  };
}

/** The type a file goes as when the request doesn't say: by its MIME type, and a document otherwise. */
function typeOf(mimeType: string): AttachmentType {
  const kind = mimeType.split("/")[0];
  return kind === "image" || kind === "video" || kind === "audio" ? kind : "document";
}

/** S3 metadata travels in headers, which only carry ASCII. */
const NAME_KEY = "filename";
const TYPE_KEY = "type";

export interface UploadInput {
  conversationId: string;
  /** The body's Content-Type, without parameters. */
  contentType?: string;
  contentLength?: number;
  fileName?: string;
  body: Readable;
}

/** Stores the body of the request as a file of the conversation, ready to be sent in a message. */
export async function uploadFile(req: Request, input: UploadInput): Promise<Omit<ApiAttachment, "url">> {
  const { conversation, forbidden } = await loadAuthorizedConversation(req, input.conversationId, "messages:send");
  if (forbidden) throw new HttpError(403, "forbidden");
  if (!conversation) throw new HttpError(404, "not_found");

  // A document's type comes from its name: servers often send them as octet-stream.
  const declared = input.contentType && input.contentType !== "application/octet-stream" ? input.contentType : undefined;
  const mimeType = declared ?? (input.fileName ? documentMimeType(input.fileName) : null);
  if (!mimeType) throw new HttpError(400, "attachment_type_mismatch");
  const type = typeOf(mimeType);
  const fileName = input.fileName;
  if (!matchesType({ type, mimeType, fileName })) throw new HttpError(400, "attachment_type_mismatch");
  if (input.contentLength === undefined) throw new HttpError(411, "length_required");
  if (!isWithinLimit(type, input.contentLength)) throw new HttpError(413, "attachment_too_large");

  const ext = mimeType.split("/")[1]?.split(";")[0]?.replace(/[^a-z0-9.+-]/gi, "") || "bin";
  const fileId = `${randomUUID()}.${ext}`;
  const metadata: Record<string, string> = { [TYPE_KEY]: type };
  if (fileName) metadata[NAME_KEY] = encodeURIComponent(fileName);
  await putObjectStream(fileKey(String(conversation.accountId), input.conversationId, fileId), input.body, {
    sizeBytes: input.contentLength,
    mimeType,
    metadata,
  });
  return { fileId, type, mimeType, sizeBytes: input.contentLength, fileName };
}

/**
 * Turns the `{ fileId }` of a message to send into the attachment it stands for, from what was
 * stored with it. Attachments given in full are left as they are.
 */
export async function resolveFileReferences(
  req: Request,
  conversationId: string | undefined,
  attachments: (Attachment | { fileId: string })[] | undefined,
): Promise<Attachment[] | undefined> {
  if (!attachments?.some((a) => "fileId" in a)) return attachments as Attachment[] | undefined;
  if (!conversationId) throw new HttpError(400, "attachments_require_conversation");
  const { conversation, forbidden } = await loadAuthorizedConversation(req, conversationId, "messages:send");
  if (forbidden) throw new HttpError(403, "forbidden");
  if (!conversation) throw new HttpError(404, "not_found");
  return Promise.all(
    attachments.map(async (a): Promise<Attachment> => {
      if (!("fileId" in a)) return a;
      const s3Key = fileKey(String(conversation.accountId), conversationId, a.fileId);
      const stored = await headObject(s3Key);
      if (!stored?.mimeType) throw new HttpError(400, "file_not_found");
      const name = stored.metadata[NAME_KEY];
      return {
        type: (stored.metadata[TYPE_KEY] as AttachmentType | undefined) ?? typeOf(stored.mimeType),
        s3Key,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        fileName: name ? decodeURIComponent(name) : undefined,
      };
    }),
  );
}
