import { Router, type Router as ExpressRouter } from "express";
import { Message } from "@messages/db";
import type { UploadFileResponse } from "@messages/shared-types";
import { resolveRequester } from "../middleware/requester.js";
import { loadAuthorizedConversation } from "../lib/conversationAccess.js";
import { fileKey, uploadFile } from "../lib/files.js";
import { getObjectStream } from "../lib/s3.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { fileId as fileIdSchema, uploadFileQuerySchema } from "../lib/schemas.js";

/** Files of a conversation, uploaded and downloaded through the API. Mounted at "/", so auth goes per route. */
export const filesRouter: ExpressRouter = Router();

/** The body of the request is the file: its Content-Type says what it is. */
filesRouter.post(
  "/conversations/:id/files",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const { fileName } = uploadFileQuerySchema.parse(req.query);
    const length = req.headers["content-length"];
    const file = await uploadFile(req, {
      conversationId: req.params.id!,
      contentType: req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() || undefined,
      contentLength: length && /^\d+$/.test(length) ? Number(length) : undefined,
      fileName,
      body: req,
    });
    const body: UploadFileResponse = { file };
    res.status(201).json(body);
  }),
);

/** A file of a message that is still there: deleting the message ends the access to it. */
filesRouter.get(
  "/conversations/:id/files/:fileId",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const conversationId = req.params.id!;
    const fileId = fileIdSchema.safeParse(req.params.fileId);
    if (!fileId.success) return res.status(404).json({ error: "not_found" });
    const { conversation, forbidden } = await loadAuthorizedConversation(req, conversationId, "messages:read");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const s3Key = fileKey(String(conversation.accountId), conversationId, fileId.data);
    const message = await Message.findOne({
      conversationId: conversation._id,
      "attachments.s3Key": s3Key,
      viewOnce: { $ne: true },
    }).select("attachments");
    const attachment = message?.attachments.find((a) => a.s3Key === s3Key);
    const stored = attachment && (await getObjectStream(s3Key));
    if (!attachment || !stored) return res.status(404).json({ error: "not_found" });

    // Always a download, never a page of this site: a file could be an SVG or HTML in disguise.
    const name = attachment.fileName ?? fileId.data;
    res.setHeader("Content-Type", attachment.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    );
    res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'");
    res.setHeader("Cache-Control", "private, max-age=3600");
    if (stored.sizeBytes !== undefined) res.setHeader("Content-Length", String(stored.sizeBytes));
    stored.body.on("error", (err) => {
      req.log.error(err, "could not stream a file");
      res.destroy(err);
    });
    stored.body.pipe(res);
  }),
);
