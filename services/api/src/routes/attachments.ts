import { Router, type Router as ExpressRouter } from "express";
import { Message } from "@messages/db";
import type {
  AttachmentUrlResponse,
  PresignAttachmentRequest,
  PresignAttachmentResponse,
} from "@messages/shared-types";
import { resolveRequester } from "../middleware/requester.js";
import { loadAuthorizedConversation } from "../lib/conversationAccess.js";
import { buildAttachmentKey, presignDownload, presignUpload } from "../lib/s3.js";
import { attachmentKeyPrefix, isWithinLimit, matchesType } from "../lib/attachmentLimits.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { validateBody } from "../lib/validate.js";
import { attachmentUrlQuerySchema, presignAttachmentSchema } from "../lib/schemas.js";

export const attachmentsRouter: ExpressRouter = Router();

attachmentsRouter.use(resolveRequester, (req, res, next) => {
  // API tokens upload and download through /conversations/:id/files, which never show where files are kept.
  if (req.apiToken) return res.status(404).json({ error: "not_found" });
  next();
});

attachmentsRouter.post(
  "/presign",
  validateBody(presignAttachmentSchema),
  asyncHandler(async (req, res) => {
    const { mimeType, sizeBytes, type, fileName, conversationId } = req.body as PresignAttachmentRequest;

    if (!matchesType({ type, mimeType, fileName })) {
      return res.status(400).json({ error: "attachment_type_mismatch" });
    }
    if (!isWithinLimit(type, sizeBytes)) {
      return res.status(413).json({ error: "attachment_too_large" });
    }

    const { conversation, forbidden } = await loadAuthorizedConversation(
      req,
      conversationId,
      "messages:send",
    );
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const s3Key = buildAttachmentKey({
      accountId: String(conversation.accountId),
      conversationId,
      mimeType,
    });
    const uploadUrl = await presignUpload(s3Key, mimeType);

    const body: PresignAttachmentResponse = {
      uploadUrl,
      s3Key,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };
    res.json(body);
  }),
);

/** Short-lived download URL for an attachment, e.g. one that arrived over realtime without a URL. */
attachmentsRouter.get(
  "/url",
  asyncHandler(async (req, res) => {
    const { conversationId, s3Key } = attachmentUrlQuerySchema.parse(req.query);
    const { conversation, forbidden } = await loadAuthorizedConversation(
      req,
      conversationId,
      "messages:read",
    );
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    if (!conversation) return res.status(404).json({ error: "not_found" });

    const prefix = attachmentKeyPrefix(String(conversation.accountId), conversationId);
    if (!s3Key.startsWith(prefix) || s3Key.includes("..")) {
      return res.status(403).json({ error: "forbidden" });
    }
    // Only files of a message that is still there: deleting it ends the access to them.
    // A view-once file is only opened through POST /messages/:id/open.
    const message = await Message.findOne({
      conversationId: conversation._id,
      "attachments.s3Key": s3Key,
      viewOnce: { $ne: true },
    }).select("attachments");
    const attachment = message?.attachments.find((a) => a.s3Key === s3Key);
    if (!attachment) return res.status(404).json({ error: "not_found" });
    const body: AttachmentUrlResponse = {
      url: await presignDownload(s3Key, { fileName: attachment.fileName }),
    };
    res.json(body);
  }),
);
