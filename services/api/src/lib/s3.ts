import { randomUUID } from "node:crypto";
import { S3Client, HeadObjectCommand, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { required } from "../env.js";

let client: S3Client | undefined;

/**
 * AWS S3 by default. Set `S3_ENDPOINT` to use any S3-compatible store instead, e.g.
 * Cloudflare R2 (`https://<account_id>.r2.cloudflarestorage.com`, with `S3_REGION=auto`).
 */
function s3(): S3Client {
  if (!client) {
    const endpoint = process.env.S3_ENDPOINT?.trim() || undefined;
    client = new S3Client({
      region: required("S3_REGION"),
      endpoint,
      // SDK >= 3.729 adds CRC32 checksums to every request by default. A presigned
      // browser upload can't send a checksum the server computed, and R2 rejects
      // some of these params, so only checksum when an operation requires it.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return client;
}

export function buildAttachmentKey(params: {
  accountId: string;
  conversationId: string;
  mimeType: string;
}): string {
  const ext = params.mimeType.split("/")[1] ?? "bin";
  return `accounts/${params.accountId}/conversations/${params.conversationId}/${randomUUID()}.${ext}`;
}

export function avatarKeyPrefix(accountId: string): string {
  return `avatars/${accountId}/`;
}

export function buildAvatarKey(params: { accountId: string; mimeType: string }): string {
  const ext = params.mimeType.split("/")[1] ?? "bin";
  return `${avatarKeyPrefix(params.accountId)}${randomUUID()}.${ext}`;
}

export async function presignUpload(s3Key: string, mimeType: string) {
  const command = new PutObjectCommand({
    Bucket: required("S3_BUCKET"),
    Key: s3Key,
    ContentType: mimeType,
  });
  const uploadUrl = await getSignedUrl(s3(), command, { expiresIn: 300 });
  return uploadUrl;
}

export async function presignDownload(s3Key: string, expiresInSeconds = 300) {
  const command = new GetObjectCommand({ Bucket: required("S3_BUCKET"), Key: s3Key });
  return getSignedUrl(s3(), command, { expiresIn: expiresInSeconds });
}

/** Returns the stored object's size in bytes, or null if it doesn't exist. */
export async function getObjectSize(s3Key: string): Promise<number | null> {
  try {
    const head = await s3().send(
      new HeadObjectCommand({ Bucket: required("S3_BUCKET"), Key: s3Key }),
    );
    return head.ContentLength ?? 0;
  } catch {
    return null;
  }
}
