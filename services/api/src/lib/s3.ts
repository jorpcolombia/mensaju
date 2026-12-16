import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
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

/** encodeURIComponent leaves out a few characters that a header value can't carry. */
const encodeRfc5987 = (text: string) =>
  encodeURIComponent(text).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export function buildAttachmentKey(params: {
  accountId: string;
  conversationId: string;
  mimeType: string;
}): string {
  return `accounts/${params.accountId}/conversations/${params.conversationId}/${randomFileName(params.mimeType)}`;
}

/** A file of a broadcast list, before it is copied to each member's conversation. */
export function buildBroadcastAttachmentKey(params: { accountId: string; listId: string; mimeType: string }): string {
  return `accounts/${params.accountId}/broadcasts/${params.listId}/${randomFileName(params.mimeType)}`;
}

function randomFileName(mimeType: string): string {
  const ext = mimeType.split("/")[1]?.split(";")[0] ?? "bin";
  return `${randomUUID()}.${ext}`;
}

export function avatarKeyPrefix(ownerId: string): string {
  return `avatars/${ownerId}/`;
}

export function buildAvatarKey(params: { ownerId: string; mimeType: string }): string {
  const ext = params.mimeType.split("/")[1] ?? "bin";
  return `${avatarKeyPrefix(params.ownerId)}${randomUUID()}.${ext}`;
}

export function buildStickerKey(packId: string): string {
  return `stickers/${packId}/${randomUUID()}.webp`;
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

interface DownloadOptions {
  fileName?: string;
  expiresInSeconds?: number;
}

/**
 * A download link that lasts between half of `expiresInSeconds` and all of it. Links are signed
 * as of fixed moments, so asking again soon after gives the same one and browsers can reuse the
 * file they already have. With `fileName` the browser saves the file under that name.
 */
export async function presignDownload(s3Key: string, { fileName, expiresInSeconds = 60 * 60 }: DownloadOptions = {}) {
  const command = new GetObjectCommand({
    Bucket: required("S3_BUCKET"),
    Key: s3Key,
    ResponseCacheControl: `private, max-age=${expiresInSeconds}`,
    ResponseContentDisposition: fileName && `attachment; filename*=UTF-8''${encodeRfc5987(fileName)}`,
  });
  const step = (expiresInSeconds / 2) * 1000;
  const signingDate = new Date(Math.floor(Date.now() / step) * step);
  return getSignedUrl(s3(), command, { expiresIn: expiresInSeconds, signingDate });
}

export async function putObject(s3Key: string, body: Buffer, mimeType: string): Promise<void> {
  await s3().send(
    new PutObjectCommand({ Bucket: required("S3_BUCKET"), Key: s3Key, Body: body, ContentType: mimeType }),
  );
}

export async function copyObject(from: string, to: string): Promise<void> {
  const bucket = required("S3_BUCKET");
  await s3().send(new CopyObjectCommand({ Bucket: bucket, Key: to, CopySource: `${bucket}/${encodeURI(from)}` }));
}

export async function deleteObject(s3Key: string): Promise<void> {
  await s3().send(new DeleteObjectCommand({ Bucket: required("S3_BUCKET"), Key: s3Key }));
}

/** Returns the stored object, or null if it doesn't exist. */
export async function getObject(s3Key: string): Promise<Buffer | null> {
  try {
    const object = await s3().send(new GetObjectCommand({ Bucket: required("S3_BUCKET"), Key: s3Key }));
    return object.Body ? Buffer.from(await object.Body.transformToByteArray()) : null;
  } catch (err) {
    if ((err as Error).name === "NoSuchKey") return null;
    throw err;
  }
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

/** Stores a body that arrives as a stream of exactly `sizeBytes`, with metadata to read back with `headObject`. */
export async function putObjectStream(
  s3Key: string,
  body: Readable,
  { sizeBytes, mimeType, metadata }: { sizeBytes: number; mimeType: string; metadata?: Record<string, string> },
): Promise<void> {
  await s3().send(
    new PutObjectCommand({
      Bucket: required("S3_BUCKET"),
      Key: s3Key,
      Body: body,
      ContentLength: sizeBytes,
      ContentType: mimeType,
      Metadata: metadata,
    }),
  );
}

export interface StoredObjectInfo {
  sizeBytes: number;
  mimeType?: string;
  metadata: Record<string, string>;
}

/** What is stored under `s3Key`, without its content; null if nothing is. */
export async function headObject(s3Key: string): Promise<StoredObjectInfo | null> {
  try {
    const head = await s3().send(new HeadObjectCommand({ Bucket: required("S3_BUCKET"), Key: s3Key }));
    return { sizeBytes: head.ContentLength ?? 0, mimeType: head.ContentType, metadata: head.Metadata ?? {} };
  } catch {
    return null;
  }
}

/** The stored object as a stream, to pass on without holding it in memory; null if it doesn't exist. */
export async function getObjectStream(
  s3Key: string,
): Promise<{ body: Readable; sizeBytes?: number; mimeType?: string } | null> {
  try {
    const object = await s3().send(new GetObjectCommand({ Bucket: required("S3_BUCKET"), Key: s3Key }));
    return object.Body ? { body: object.Body as Readable, sizeBytes: object.ContentLength, mimeType: object.ContentType } : null;
  } catch (err) {
    if ((err as Error).name === "NoSuchKey") return null;
    throw err;
  }
}
