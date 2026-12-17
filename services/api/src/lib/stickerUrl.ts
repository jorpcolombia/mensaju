import type { MessageStickerDoc } from "@messages/db";
import type { Sticker } from "@messages/shared-types";

/** Stickers that ship with the app have ids like `mensaju:hola`; the rest are Sticker ids. */
const BUILT_IN = "mensaju:";

export const builtInStickerId = (slug: string) => `${BUILT_IN}${slug}`;

/** The same address every time, so each sticker is downloaded once per device. */
export function stickerUrl(stickerId: string): string {
  return stickerId.startsWith(BUILT_IN)
    ? `/stickers/mensaju/${stickerId.slice(BUILT_IN.length)}.webp`
    : `/api/stickers/${stickerId}/image`;
}

/** A message's sticker as the apps get it. One from KLIPY keeps KLIPY's address and says so. */
export function toMessageSticker(doc: MessageStickerDoc): Sticker {
  if (doc.provider === "klipy" && doc.url) {
    return {
      id: doc.stickerId,
      url: doc.url,
      label: doc.label,
      animated: doc.animated,
      provider: "klipy",
      ...(doc.gif ? { gif: true } : {}),
      ...(doc.width && doc.height ? { width: doc.width, height: doc.height } : {}),
    };
  }
  return { id: doc.stickerId, url: stickerUrl(doc.stickerId), label: doc.label, animated: doc.animated };
}
