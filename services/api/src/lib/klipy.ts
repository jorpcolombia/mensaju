import { createHmac } from "node:crypto";
import type { KlipyConfigResponse } from "@messages/shared-types";
import type { MessageStickerDoc } from "@messages/db";
import type { Request } from "express";
import { z } from "zod";
import { env } from "../env.js";

/**
 * GIFs and stickers from KLIPY. Its terms want the apps to search it and load its media themselves,
 * straight from KLIPY, without our server in between and without copies of their files: so the
 * server only hands out the key and keeps, in the message, the address the sender's app got.
 */

const KLIPY_ID = "klipy:";
const MEDIA_HOST = "static.klipy.com";

export const isKlipyStickerId = (id: string) => id.startsWith(KLIPY_ID);

/** What an app sends: one of the item's own file addresses, never one of ours or anyone else's. */
export const klipyPickSchema = z.object({
  type: z.enum(["gif", "sticker"]),
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[A-Za-z0-9_-]+$/),
  title: z.string().trim().max(120).optional(),
  url: z
    .string()
    .max(500)
    .refine((value) => {
      // Not an address at all fails here too: zod runs every check, so `.url()` would not stop it.
      const url = URL.canParse(value) ? new URL(value) : null;
      return url?.protocol === "https:" && url.hostname === MEDIA_HOST;
    }, "klipy_url_not_allowed"),
  width: z.number().int().positive().max(4096).optional(),
  height: z.number().int().positive().max(4096).optional(),
});
export type KlipyPickInput = z.infer<typeof klipyPickSchema>;

/** How a pick is kept in the message: as a sticker, which the apps already installed know how to show. */
export function klipySticker(pick: KlipyPickInput): MessageStickerDoc {
  return {
    stickerId: `${KLIPY_ID}${pick.slug}`,
    label: pick.title || (pick.type === "gif" ? "GIF" : "Sticker"),
    animated: true,
    provider: "klipy",
    url: pick.url,
    gif: pick.type === "gif" || undefined,
    width: pick.width,
    height: pick.height,
  };
}

/** KLIPY's `customer_id`: stable per person, and nothing that tells KLIPY who they are here. */
export function klipyCustomerId(req: Request, key: string): string {
  const who = req.user ? `user:${req.user._id}` : req.customerId ? `customer:${req.customerId}` : "anonymous";
  return createHmac("sha256", key).update(who).digest("hex").slice(0, 32);
}

export function klipyConfig(req: Request): KlipyConfigResponse {
  const key = env.klipyApiKey || null;
  return { appKey: key, customerId: key ? klipyCustomerId(req, key) : "" };
}
