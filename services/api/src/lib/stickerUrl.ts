/** Stickers that ship with the app have ids like `mensaju:hola`; the rest are Sticker ids. */
const BUILT_IN = "mensaju:";

export const builtInStickerId = (slug: string) => `${BUILT_IN}${slug}`;

/** The same address every time, so each sticker is downloaded once per device. */
export function stickerUrl(stickerId: string): string {
  return stickerId.startsWith(BUILT_IN)
    ? `/stickers/mensaju/${stickerId.slice(BUILT_IN.length)}.webp`
    : `/api/stickers/${stickerId}/image`;
}
