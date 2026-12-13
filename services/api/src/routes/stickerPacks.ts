import express, { Router, type Request, type Router as ExpressRouter } from "express";
import { Sticker, StickerPack } from "@messages/db";
import type { ListStickerPacksResponse, StickerPackResponse, StickerResponse } from "@messages/shared-types";
import { Types } from "mongoose";
import { asyncHandler } from "../lib/asyncHandler.js";
import { HttpError } from "../lib/httpError.js";
import { buildStickerKey, putObject } from "../lib/s3.js";
import { stickerPackSchema, uploadStickerQuerySchema } from "../lib/schemas.js";
import { toStickerImage } from "../lib/stickerImage.js";
import {
  MAX_PACKS_PER_ORGANIZATION,
  MAX_STICKERS_PER_PACK,
  organizationPacks,
  toStickerDto,
} from "../lib/stickers.js";
import { validateBody } from "../lib/validate.js";

/** An organization's own stickers. Mounted behind `loadOrganization({ admin: true })`. */
export const stickerPacksRouter: ExpressRouter = Router();

async function loadPack(req: Request) {
  const id = req.params.packId!;
  const pack = Types.ObjectId.isValid(id)
    ? await StickerPack.findOne({ _id: id, organizationId: req.organization!._id })
    : null;
  if (!pack) throw new HttpError(404, "not_found");
  return pack;
}

stickerPacksRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const body: ListStickerPacksResponse = { packs: await organizationPacks(req.organization!._id) };
    res.json(body);
  }),
);

stickerPacksRouter.post(
  "/",
  validateBody(stickerPackSchema),
  asyncHandler(async (req, res) => {
    const organizationId = req.organization!._id;
    if ((await StickerPack.countDocuments({ organizationId })) >= MAX_PACKS_PER_ORGANIZATION) {
      return res.status(409).json({ error: "too_many_sticker_packs" });
    }
    const pack = await StickerPack.create({ organizationId, name: (req.body as { name: string }).name });
    const body: StickerPackResponse = { pack: { id: String(pack._id), name: pack.name, stickers: [] } };
    res.status(201).json(body);
  }),
);

/** The pack goes; messages that carry its stickers still show them. */
stickerPacksRouter.delete(
  "/:packId",
  asyncHandler(async (req, res) => {
    const pack = await loadPack(req);
    await Sticker.updateMany({ packId: pack._id, removedAt: { $exists: false } }, { removedAt: new Date() });
    await pack.deleteOne();
    res.status(204).end();
  }),
);

/** The picture is the request's body: the server has to convert it, so it can't go straight to S3. */
stickerPacksRouter.post(
  "/:packId/stickers",
  express.raw({ type: "image/*", limit: "5mb" }),
  asyncHandler(async (req, res) => {
    const pack = await loadPack(req);
    const { label } = uploadStickerQuerySchema.parse(req.query);
    if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: "sticker_not_an_image" });
    const count = await Sticker.countDocuments({ packId: pack._id, removedAt: { $exists: false } });
    if (count >= MAX_STICKERS_PER_PACK) return res.status(409).json({ error: "sticker_pack_full" });

    const { image, animated } = await toStickerImage(req.body);
    const s3Key = buildStickerKey(String(pack._id));
    await putObject(s3Key, image, "image/webp");
    const sticker = await Sticker.create({
      packId: pack._id,
      organizationId: pack.organizationId,
      s3Key,
      label,
      animated,
    });
    const body: StickerResponse = { sticker: toStickerDto(sticker) };
    res.status(201).json(body);
  }),
);

stickerPacksRouter.delete(
  "/:packId/stickers/:stickerId",
  asyncHandler(async (req, res) => {
    const pack = await loadPack(req);
    const id = req.params.stickerId!;
    const sticker = Types.ObjectId.isValid(id)
      ? await Sticker.findOne({ _id: id, packId: pack._id, removedAt: { $exists: false } })
      : null;
    if (!sticker) return res.status(404).json({ error: "not_found" });
    sticker.removedAt = new Date();
    await sticker.save();
    res.status(204).end();
  }),
);
