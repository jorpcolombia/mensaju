import sharp from "sharp";
import { HttpError } from "./httpError.js";

// WhatsApp's own limits for a sticker.
const SIDE = 512;
const MAX_STATIC_BYTES = 100 * 1024;
const MAX_ANIMATED_BYTES = 500 * 1024;

const MAX_FRAMES = 150;
/** Of all frames together, so a small file can't unpack into gigabytes. */
const MAX_PIXELS = 120_000_000;
const FORMATS = ["png", "jpeg", "webp", "gif"];
const QUALITIES = [90, 75, 60, 45, 30];

/** Turns an uploaded picture into a 512×512 WebP, with transparent margins when it is not square. */
export async function toStickerImage(input: Buffer): Promise<{ image: Buffer; animated: boolean }> {
  const meta = await sharp(input)
    .metadata()
    .catch(() => null);
  if (!meta || !FORMATS.includes(meta.format ?? "")) throw new HttpError(400, "sticker_not_an_image");
  const frames = meta.pages ?? 1;
  const animated = frames > 1;
  if (frames > MAX_FRAMES || meta.width * (meta.pageHeight ?? meta.height) * frames > MAX_PIXELS) {
    throw new HttpError(400, "sticker_too_heavy");
  }

  // Phone photos store their orientation apart from the pixels.
  const source = animated ? sharp(input, { animated }) : sharp(input).autoOrient();
  const resized = source.resize(SIDE, SIDE, {
    fit: "contain",
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });
  for (const quality of QUALITIES) {
    const image = await resized
      .clone()
      .webp({ quality, alphaQuality: quality })
      .toBuffer()
      .catch(() => {
        throw new HttpError(400, "sticker_not_an_image");
      });
    if (image.length <= (animated ? MAX_ANIMATED_BYTES : MAX_STATIC_BYTES)) return { image, animated };
  }
  throw new HttpError(400, "sticker_too_heavy");
}
