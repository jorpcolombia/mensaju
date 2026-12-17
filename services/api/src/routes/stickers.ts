import { Router, type Router as ExpressRouter } from "express";
import { Account, Sticker, StickerFavorite } from "@messages/db";
import type { KlipyConfigResponse, ListStickersResponse } from "@messages/shared-types";
import { Types } from "mongoose";
import { resolveRequester } from "../middleware/requester.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { loadAuthorizedConversation } from "../lib/conversationAccess.js";
import { imageRateLimit } from "../lib/httpRateLimit.js";
import { getObject } from "../lib/s3.js";
import { klipyConfig } from "../lib/klipy.js";
import { listStickersQuerySchema } from "../lib/schemas.js";
import { addFavorite, favoriteOwner, listFavorites, packsForAccount } from "../lib/stickers.js";

/**
 * The picture of an uploaded sticker, for `<img>` tags, which can't send a session. Public on
 * purpose: a sticker is artwork meant to be passed around, not private content.
 */
export const stickerImagesRouter: ExpressRouter = Router();

stickerImagesRouter.get(
  "/:id/image",
  imageRateLimit,
  asyncHandler(async (req, res) => {
    const sticker = Types.ObjectId.isValid(req.params.id!) ? await Sticker.findById(req.params.id) : null;
    const image = sticker && !sticker.blockedAt && (await getObject(sticker.s3Key));
    if (!image) return res.status(404).json({ error: "not_found" });
    // The image never changes, but it can be taken down.
    res.set("Cache-Control", "public, max-age=86400").type("image/webp").send(image);
  }),
);

export const stickersRouter: ExpressRouter = Router();

stickersRouter.use(resolveRequester);

/** What can be sent in a conversation. */
stickersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { conversationId } = listStickersQuerySchema.parse(req.query);
    const { conversation, forbidden } = await loadAuthorizedConversation(req, conversationId, "messages:read");
    if (forbidden) return res.status(403).json({ error: "forbidden" });
    const account = conversation && (await Account.findById(conversation.accountId));
    if (!account) return res.status(404).json({ error: "not_found" });

    const owner = favoriteOwner(req);
    const body: ListStickersResponse = {
      packs: await packsForAccount(account),
      favorites: owner ? await listFavorites(owner) : [],
    };
    res.json(body);
  }),
);

/**
 * The key the apps search KLIPY with, and the person's `customer_id` there. For people only: an
 * account's server sends a KLIPY pick it found on its own.
 */
stickersRouter.get("/klipy", (req, res) => {
  if (!favoriteOwner(req)) return res.status(404).json({ error: "not_found" });
  const body: KlipyConfigResponse = klipyConfig(req);
  res.json(body);
});

stickersRouter.put(
  "/favorites/:stickerId",
  asyncHandler(async (req, res) => {
    const owner = favoriteOwner(req);
    if (!owner) return res.status(403).json({ error: "forbidden" });
    if (!(await addFavorite(owner, req.params.stickerId!))) return res.status(404).json({ error: "not_found" });
    res.status(204).end();
  }),
);

stickersRouter.delete(
  "/favorites/:stickerId",
  asyncHandler(async (req, res) => {
    const owner = favoriteOwner(req);
    if (!owner) return res.status(403).json({ error: "forbidden" });
    await StickerFavorite.deleteOne({ ...owner, stickerId: req.params.stickerId });
    res.status(204).end();
  }),
);
