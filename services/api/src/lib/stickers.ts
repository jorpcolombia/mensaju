import { Sticker, StickerFavorite, StickerPack, type StickerDoc } from "@messages/db";
import type { Sticker as StickerDto, StickerPack as StickerPackDto } from "@messages/shared-types";
import type { Request } from "express";
import { Types } from "mongoose";
import { builtInStickerId, stickerUrl } from "./stickerUrl.js";

/** Same limit as a WhatsApp pack. */
export const MAX_STICKERS_PER_PACK = 30;
export const MAX_PACKS_PER_ORGANIZATION = 20;

/** Drawn by services/api/scripts/build-stickers.mjs into apps/web/public/stickers/mensaju. */
const BUILT_IN_STICKERS: [slug: string, label: string, animated?: boolean][] = [
  ["hola", "¡Hola!", true],
  ["gracias", "¡Gracias!"],
  ["listo", "¡Listo!"],
  ["si", "Sí"],
  ["no", "No"],
  ["risa", "Jajaja", true],
  ["amor", "Con amor", true],
  ["sorpresa", "¡Guau!"],
  ["triste", "Lo siento"],
  ["duda", "¿Cómo así?"],
  ["espera", "Un momento"],
  ["en-camino", "En camino", true],
  ["fiesta", "¡A celebrar!"],
  ["buenas-noches", "Buenas noches"],
  ["cafe", "¿Un café?"],
];

const BUILT_IN_PACK: StickerPackDto = {
  id: "mensaju",
  name: "Mensaju",
  stickers: BUILT_IN_STICKERS.map(([slug, label, animated = false]) => {
    const id = builtInStickerId(slug);
    return { id, url: stickerUrl(id), label, animated };
  }),
};
const builtInById = new Map(BUILT_IN_PACK.stickers.map((s) => [s.id, s]));

export interface FavoriteOwner {
  ownerType: "user" | "customer";
  ownerId: Types.ObjectId;
}

/** Whose favorites the request is about. API tokens keep none. */
export function favoriteOwner(req: Request): FavoriteOwner | null {
  if (req.user) return { ownerType: "user", ownerId: req.user._id };
  if (req.customerId) return { ownerType: "customer", ownerId: new Types.ObjectId(req.customerId) };
  return null;
}

export function toStickerDto(doc: StickerDoc & { _id: Types.ObjectId }): StickerDto {
  const id = String(doc._id);
  return { id, url: stickerUrl(id), label: doc.label, animated: doc.animated };
}

/** An organization's packs, oldest first, with the stickers it still offers. */
export async function organizationPacks(organizationId: Types.ObjectId): Promise<StickerPackDto[]> {
  const packs = await StickerPack.find({ organizationId }).sort({ createdAt: 1 });
  const stickers = await Sticker.find({
    packId: { $in: packs.map((p) => p._id) },
    removedAt: { $exists: false },
  }).sort({ createdAt: 1, _id: 1 });
  return packs.map((p) => ({
    id: String(p._id),
    name: p.name,
    stickers: stickers.filter((s) => s.packId.equals(p._id)).map(toStickerDto),
  }));
}

/** Packs that both sides of a conversation with this account may use. */
export async function packsForAccount(account: { organizationId?: Types.ObjectId }): Promise<StickerPackDto[]> {
  const own = account.organizationId ? await organizationPacks(account.organizationId) : [];
  return [...own.filter((p) => p.stickers.length > 0), BUILT_IN_PACK];
}

/** Those still offered, whoever they belong to. */
async function findStickers(ids: string[]) {
  const found = new Map<string, { sticker: StickerDto; organizationId?: Types.ObjectId }>();
  for (const id of ids) {
    const sticker = builtInById.get(id);
    if (sticker) found.set(id, { sticker });
  }
  const uploaded = await Sticker.find({
    _id: { $in: ids.filter((id) => !builtInById.has(id) && Types.ObjectId.isValid(id)) },
    removedAt: { $exists: false },
  });
  for (const s of uploaded) {
    found.set(String(s._id), { sticker: toStickerDto(s), organizationId: s.organizationId });
  }
  return found;
}

/** Newest first. */
export async function listFavorites(owner: FavoriteOwner): Promise<StickerDto[]> {
  const favorites = await StickerFavorite.find({ ...owner }).sort({ createdAt: -1, _id: -1 }).limit(200);
  const found = await findStickers(favorites.map((f) => f.stickerId));
  return favorites.flatMap((f) => found.get(f.stickerId)?.sticker ?? []);
}

/** Returns false when there is no such sticker. */
export async function addFavorite(owner: FavoriteOwner, stickerId: string): Promise<boolean> {
  if (!(await findStickers([stickerId])).has(stickerId)) return false;
  await StickerFavorite.updateOne({ ...owner, stickerId }, {}, { upsert: true });
  return true;
}

/**
 * The sticker, if it may be sent in a conversation with `account`: it is in one of the packs
 * offered there, or the sender kept it as a favorite, wherever they got it.
 */
export async function findSendableSticker(
  stickerId: string,
  account: { organizationId?: Types.ObjectId },
  owner: FavoriteOwner | null,
): Promise<StickerDto | null> {
  const found = (await findStickers([stickerId])).get(stickerId);
  if (!found) return null;
  const { sticker, organizationId } = found;
  if (!organizationId || account.organizationId?.equals(organizationId)) return sticker;
  return owner && (await StickerFavorite.exists({ ...owner, stickerId })) ? sticker : null;
}
