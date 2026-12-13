/**
 * Draws the stickers that ship with the app: the bubble "u" of the logo, with a face.
 * Their names and labels are listed in src/lib/stickers.ts. After a change here, run
 *
 *   node services/api/scripts/build-stickers.mjs
 *
 * and commit what it writes to apps/web/public/stickers/mensaju.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const OUT = fileURLToPath(new URL("../../../apps/web/public/stickers/mensaju/", import.meta.url));

const INK = "#12282a";
const PETROL = "#0f3d3e";
const MANGO = "#ffb627";
const RED = "#e2473b";
const SKY = "#7cc4d8";
const PINK = "#ff8f7d";

// As in apps/web/app/icon.svg, on a 200×200 grid.
const BUBBLE_U =
  "M42 36H74Q84 36 84 46V104A16 16 0 0 0 116 104V46Q116 36 126 36H158Q168 36 168 46V136C168 156 174 170 187 179C168 185 149 178 137 160H90A58 58 0 0 1 32 102V46Q32 36 42 36Z";
const HEART = "M0 14C-30 -6 -18 -30 0 -14C18 -30 30 -6 0 14Z";

const line = (d, color = INK, width = 5) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, color = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const heart = (x, y, scale, color = RED) =>
  `<path d="${HEART}" transform="translate(${x} ${y}) scale(${scale})" fill="${color}"/>`;

/** Eyes sit on the arms of the "u", the mouth on the part that joins them. */
const EYES = {
  open: [58, 142].map((x) => dot(x, 78, 8) + dot(x + 3, 75, 2.6, "#fff")).join(""),
  happy: line("M48 82Q58 68 68 82M132 82Q142 68 152 82"),
  closed: line("M48 76Q58 88 68 76M132 76Q142 88 152 76"),
  tight: line("M50 70L64 78L50 86M150 70L136 78L150 86"),
  wide: [58, 142].map((x) => dot(x, 76, 14, "#fff") + dot(x, 76, 7)).join(""),
  side: [58, 142].map((x) => dot(x, 76, 12, "#fff") + dot(x + 5, 73, 6)).join(""),
  wink: line("M48 82Q58 68 68 82") + dot(142, 78, 8) + dot(145, 75, 2.6, "#fff"),
};
const MOUTHS = {
  smile: line("M84 136Q100 152 116 136"),
  grin: `<path d="M78 131H122Q120 155 100 155Q80 155 78 131Z" fill="${INK}"/><path d="M88 149Q100 142 112 149Q107 155 100 155Q93 155 88 149Z" fill="${PINK}"/>`,
  flat: line("M86 142H114"),
  sad: line("M84 148Q100 133 116 148"),
  round: `<ellipse cx="100" cy="142" rx="9" ry="12" fill="${INK}"/>`,
  small: line("M92 141Q100 147 108 141"),
};
const CHEEKS = dot(48, 100, 7, PINK) + dot(152, 100, 7, PINK);

/** The words, set on their own tag so they read on any chat background. */
const tag = (text, size = 30) => {
  const width = text.length * size * 0.6 + 30;
  return (
    `<g transform="translate(100 212)"><rect x="${-width / 2}" y="-24" width="${width}" height="${size + 14}" rx="${(size + 14) / 2}" fill="${PETROL}"/>` +
    `<text y="${size / 2 - 7}" font-family="Outfit, Arial Rounded MT Bold, Arial, sans-serif" font-weight="800" font-size="${size}" text-anchor="middle" fill="#fff">${text}</text></g>`
  );
};

/** The character with a white edge, like a cut-out. `turn` rocks it around its foot. */
function character({ eyes, mouth, cheeks = true, turn = 0, lift = 0, behind = "", front = "", text, body = MANGO, size }) {
  const figure = `<path d="${BUBBLE_U}" fill="${body}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>${cheeks ? CHEEKS : ""}${EYES[eyes]}${MOUTHS[mouth]}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-16 -6 248 248">
    <defs><filter id="cut" x="-20%" y="-20%" width="140%" height="140%">
      <feMorphology in="SourceAlpha" operator="dilate" radius="5" result="edge"/>
      <feFlood flood-color="#fff"/><feComposite in2="edge" operator="in" result="white"/>
      <feMerge><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter></defs>
    <g filter="url(#cut)">
      ${behind}
      <g transform="translate(0 ${-lift}) rotate(${turn} 100 165)">${figure}${front}</g>
      ${text ? tag(text, size) : ""}
    </g></svg>`;
}

/** A raised arm, waving from the shoulder. */
const arm = (turn) =>
  `<g transform="rotate(${turn} 164 104)"><path d="M160 106L198 66" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><circle cx="203" cy="58" r="17" fill="${MANGO}" stroke="${INK}" stroke-width="5"/><path d="M160 106L198 66" stroke="${MANGO}" stroke-width="14" stroke-linecap="round"/></g>`;
const badge = (x, y, color, mark) =>
  `<circle cx="${x}" cy="${y}" r="27" fill="${color}" stroke="${INK}" stroke-width="5"/>${line(mark, "#fff", 8)}`;
const confetti = [
  [8, 30, MANGO, 20], [30, 8, RED, 60], [98, 10, SKY, 10], [176, 6, MANGO, 45], [200, 40, RED, 15],
  [4, 84, SKY, 70], [208, 92, PINK, 30], [100, 60, RED, 35], [10, 140, PINK, 15], [206, 140, SKY, 60],
]
  .map(([x, y, color, turn]) => `<rect x="-5" y="-9" width="10" height="18" rx="3" fill="${color}" transform="translate(${x} ${y}) rotate(${turn})"/>`)
  .join("");
const wave = (t) => Math.sin(t * Math.PI * 2);

/** A still picture, or a function of t (0 to 1) for one that moves. */
const STICKERS = {
  hola: (t) =>
    character({ eyes: "happy", mouth: "grin", turn: wave(t) * 3, behind: arm(wave(t * 2) * 13 - 4), text: "¡Hola!" }),
  gracias: character({ eyes: "closed", mouth: "smile", front: heart(100, 66, 1), text: "¡Gracias!" }),
  listo: character({ eyes: "wink", mouth: "grin", front: badge(176, 46, "#17694a", "M164 47L173 56L189 37"), text: "¡Listo!" }),
  si: character({ eyes: "happy", mouth: "smile", lift: 4, text: "¡Sí!", size: 34 }),
  no: character({ eyes: "closed", mouth: "flat", cheeks: false, turn: -7, front: badge(176, 46, RED, "M166 36L186 56M186 36L166 56"), text: "No", size: 34 }),
  risa: (t) =>
    character({
      eyes: "tight",
      mouth: "grin",
      turn: wave(t * 2) * 6,
      lift: Math.abs(wave(t)) * 7,
      front: `<path d="M34 92Q22 108 34 112Q44 108 34 92Z" fill="${SKY}"/><path d="M166 92Q178 108 166 112Q156 108 166 92Z" fill="${SKY}"/>`,
      text: "Jajaja",
    }),
  amor: (t) => {
    const beat = 1 + Math.max(0, wave(t)) * 0.28;
    return character({
      eyes: "happy",
      mouth: "smile",
      front: heart(100, 62, 1.25 * beat),
      behind: heart(14, 48 - wave(t) * 8, 0.8, PINK) + heart(200, 44 + wave(t) * 8, 0.9),
    });
  },
  sorpresa: character({ eyes: "wide", mouth: "round", front: line("M100 14V34M72 18L78 34M128 18L122 34", RED, 6), text: "¡Guau!" }),
  triste: character({ eyes: "open", mouth: "sad", cheeks: false, front: `<path d="M58 92Q46 112 58 117Q70 112 58 92Z" fill="${SKY}" stroke="${INK}" stroke-width="3"/>${line("M46 62L64 56M154 62L136 56")}`, text: "Lo siento" }),
  duda: character({ eyes: "side", mouth: "small", cheeks: false, turn: 6, front: `<text x="100" y="78" font-family="Arial, sans-serif" font-weight="900" font-size="66" text-anchor="middle" fill="${PETROL}" stroke="#fff" stroke-width="3">?</text>`, text: "¿Cómo así?", size: 26 }),
  espera: character({
    eyes: "side",
    mouth: "flat",
    front: `<g transform="translate(100 60)"><path d="M-18 -30H18M-18 30H18" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M-14 -28H14Q14 -10 3 0Q14 10 14 28H-14Q-14 10 -3 0Q-14 -10 -14 -28Z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-9 24Q0 6 9 24Z" fill="${RED}"/></g>`,
    text: "Un momento",
    size: 25,
  }),
  "en-camino": (t) =>
    character({
      eyes: "open",
      mouth: "smile",
      turn: 5,
      lift: Math.abs(wave(t)) * 6,
      behind: [60, 100, 140].map((y, i) => line(`M${8 - ((t * 16 + i * 5) % 16)} ${y}H${24 - ((t * 16 + i * 5) % 16)}`, PETROL, 7)).join(""),
      front: `<g transform="translate(100 66)"><rect x="-21" y="-18" width="42" height="36" rx="4" fill="#d99a5b" stroke="${INK}" stroke-width="5"/><path d="M-21 -4H21M0 -18V-4" stroke="${INK}" stroke-width="4"/></g>`,
      text: "En camino",
    }),
  fiesta: character({ eyes: "happy", mouth: "grin", behind: confetti, front: `<path d="M34 34L62 -2L82 36Z" fill="${RED}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>${dot(62, -2, 7, "#fff")}${line("M48 18L70 14", "#fff", 5)}`, text: "¡A celebrar!", size: 25 }),
  "buenas-noches": character({
    eyes: "closed",
    mouth: "small",
    body: "#ffd27a",
    behind: `<path d="M196 8A28 28 0 1 0 214 50A24 24 0 0 1 196 8Z" fill="${MANGO}" stroke="${INK}" stroke-width="4"/>`,
    front: line("M88 50H106L88 70H106M108 28H120L108 42H120", PETROL, 5),
    text: "Buenas noches",
    size: 23,
  }),
  cafe: character({
    eyes: "open",
    mouth: "smile",
    front: `<g transform="translate(100 64)">${line("M18 -8H24Q32 -8 32 2Q32 12 18 12")}<path d="M-20 -14H20V8Q20 20 6 20H-6Q-20 20 -20 8Z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>${line("M-8 -24Q-14 -32 -8 -40M8 -24Q2 -32 8 -40", PETROL)}</g>`,
    text: "¿Un café?",
  }),
};

const FRAMES = 14;
const png = (svg) => sharp(Buffer.from(svg)).png().toBuffer();

await mkdir(OUT, { recursive: true });
for (const [slug, art] of Object.entries(STICKERS)) {
  const animated = typeof art === "function";
  const image = animated
    ? await sharp(await Promise.all(Array.from({ length: FRAMES }, (_, i) => png(art(i / FRAMES)))), {
        join: { animated: true },
      })
        .webp({ quality: 80, loop: 0, delay: Array(FRAMES).fill(80) })
        .toBuffer()
    : await sharp(await png(art)).webp({ quality: 88 }).toBuffer();
  const limit = (animated ? 500 : 100) * 1024;
  if (image.length > limit) throw new Error(`${slug} weighs ${image.length} bytes`);
  await writeFile(`${OUT}${slug}.webp`, image);
  console.log(slug, animated ? "animated" : "", `${Math.round(image.length / 1024)} KB`);
}
