/** The "u" of Mensaju is a message bubble: its foot is the bubble's tail. Drawn on a 200×200 grid, as in app/icon.svg. */
const BUBBLE_U =
  "M42 36H74Q84 36 84 46V104A16 16 0 0 0 116 104V46Q116 36 126 36H158Q168 36 168 46V136C168 156 174 170 187 179C168 185 149 178 137 160H90A58 58 0 0 1 32 102V46Q32 36 42 36Z";

/** The bubble on its own, as an app icon, where the full name does not fit. */
export function Logo() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <rect width="200" height="200" rx="46" fill="#0f3d3e" />
      <path transform="translate(26 25) scale(.7)" d={BUBBLE_U} fill="#ffb627" />
    </svg>
  );
}

// "mensaj" set in Outfit Black and converted to outlines, so the name needs no extra font.
const MENSAJ =
  "M49.39 0L9.55 0L9.55-100L49.39-100L49.39 0ZM110.98 0L71.14 0L71.14-57.32Q71.14-62.4 68.09-65.35Q65.04-68.29 60.37-68.29L60.37-68.29Q57.11-68.29 54.57-66.97Q52.03-65.65 50.71-63.21Q49.39-60.77 49.39-57.32L49.39-57.32L33.94-63.01Q33.94-75.2 39.33-83.94Q44.72-92.68 53.86-97.36Q63.01-102.03 74.59-102.03L74.59-102.03Q84.76-102.03 92.99-97.15Q101.22-92.28 106.1-83.64Q110.98-75 110.98-63.21L110.98-63.21L110.98 0ZM172.56 0L132.72 0L132.72-57.32Q132.72-62.4 129.68-65.35Q126.63-68.29 121.95-68.29L121.95-68.29Q118.7-68.29 116.16-66.97Q113.62-65.65 112.3-63.21Q110.98-60.77 110.98-57.32L110.98-57.32L87.6-57.11Q87.6-71.14 93.19-81.2Q98.78-91.26 108.74-96.65Q118.7-102.03 131.5-102.03L131.5-102.03Q143.5-102.03 152.74-96.95Q161.99-91.87 167.28-82.32Q172.56-72.76 172.56-59.35L172.56-59.35L172.56 0ZM238.41 2.44L238.41 2.44Q220.94 2.44 207.72-4.17Q194.51-10.77 187.09-22.66Q179.68-34.55 179.68-50L179.68-50Q179.68-65.24 186.89-77.03Q194.11-88.82 206.71-95.63Q219.31-102.44 235.16-102.44L235.16-102.44Q250.81-102.44 262.81-96.04Q274.8-89.63 281.61-78.25Q288.42-66.87 288.42-52.24L288.42-52.24Q288.42-49.19 288.11-45.83Q287.81-42.48 286.79-38.01L286.79-38.01L196.54-37.4L196.54-61.79L271.95-62.4L253.46-51.63Q253.46-59.76 251.52-64.94Q249.59-70.12 245.73-72.76Q241.87-75.41 235.98-75.41L235.98-75.41Q229.88-75.41 225.41-72.36Q220.94-69.31 218.6-63.62Q216.26-57.93 216.26-49.8L216.26-49.8Q216.26-41.46 218.8-35.87Q221.34-30.29 226.22-27.44Q231.1-24.59 238.41-24.59L238.41-24.59Q245.53-24.59 250.91-26.93Q256.3-29.27 260.77-34.35L260.77-34.35L280.69-14.63Q273.17-6.1 262.6-1.83Q252.03 2.44 238.41 2.44ZM400.81 0L360.98 0L360.98-56.1Q360.98-61.99 357.62-65.14Q354.27-68.29 349.19-68.29L349.19-68.29Q345.73-68.29 342.99-66.87Q340.24-65.45 338.72-62.7Q337.19-59.96 337.19-56.1L337.19-56.1L321.75-63.01Q321.75-75.2 327.13-83.94Q332.52-92.68 341.97-97.36Q351.42-102.03 363.42-102.03L363.42-102.03Q374.19-102.03 382.62-97.26Q391.06-92.48 395.94-84.25Q400.81-76.02 400.81-65.24L400.81-65.24L400.81 0ZM337.19 0L297.36 0L297.36-100L337.19-100L337.19 0ZM454.68 3.05L454.68 3.05Q445.32 3.05 435.98 0.61Q426.63-1.83 418.6-6.1Q410.57-10.37 405.08-15.85L405.08-15.85L426.02-37.4Q430.89-32.52 437.7-29.68Q444.51-26.83 452.03-26.83L452.03-26.83Q455.49-26.83 457.42-27.74Q459.35-28.66 459.35-30.29L459.35-30.29Q459.35-33.13 456-34.55Q452.64-35.98 447.46-37.2Q442.28-38.41 436.48-40.35Q430.69-42.28 425.41-45.63Q420.12-48.98 416.87-54.98Q413.62-60.98 413.62-70.33L413.62-70.33Q413.62-79.88 419-87.3Q424.39-94.72 434.25-99.08Q444.11-103.45 457.11-103.45L457.11-103.45Q470.32-103.45 482.72-98.98Q495.12-94.51 502.44-85.57L502.44-85.57L481.3-64.02Q476.22-69.72 470.12-71.65Q464.02-73.58 459.96-73.58L459.96-73.58Q456.1-73.58 454.57-72.46Q453.05-71.34 453.05-69.72L453.05-69.72Q453.05-67.48 456.3-66.06Q459.55-64.63 464.74-63.41Q469.92-62.2 475.61-60.16Q481.3-58.13 486.48-54.47Q491.67-50.81 494.92-44.82Q498.17-38.82 498.17-29.27L498.17-29.27Q498.17-14.43 486.38-5.69Q474.59 3.05 454.68 3.05ZM552.03 2.03L552.03 2.03Q538.01 2.03 527.24-4.67Q516.46-11.38 510.37-23.07Q504.27-34.76 504.27-50L504.27-50Q504.27-65.24 510.37-77.03Q516.46-88.82 527.24-95.43Q538.01-102.03 552.03-102.03L552.03-102.03Q560.77-102.03 568.19-99.08Q575.61-96.14 580.59-90.85Q585.57-85.57 586.99-78.66L586.99-78.66L586.99-21.34Q585.57-14.43 580.59-9.15Q575.61-3.86 568.19-0.92Q560.77 2.03 552.03 2.03ZM560.98-32.93L560.98-32.93Q568.5-32.93 573.07-37.7Q577.64-42.48 577.64-50L577.64-50Q577.64-55.08 575.61-58.84Q573.58-62.6 569.82-64.84Q566.06-67.07 561.18-67.07L561.18-67.07Q556.3-67.07 552.54-64.84Q548.78-62.6 546.54-58.74Q544.31-54.88 544.31-50L544.31-50Q544.31-45.12 546.44-41.26Q548.58-37.4 552.44-35.16Q556.3-32.93 560.98-32.93ZM615.24 0L576.42 0L576.42-26.83L581.91-51.22L576.42-75.41L576.42-100L615.24-100L615.24 0ZM629.47 45.94L629.47 45.94Q618.29 45.94 609.86 42.07Q601.42 38.21 595.53 31.71L595.53 31.71L619.72 7.52Q621.75 9.55 623.48 10.26Q625.2 10.98 626.83 10.98L626.83 10.98Q630.28 10.98 632.22 9.04Q634.15 7.11 634.15 2.64L634.15 2.64L634.15-100L673.98-100L673.98 1.83Q673.98 14.63 668.5 24.59Q663.01 34.55 653.05 40.24Q643.09 45.94 629.47 45.94ZM654.07-109.35L654.07-109.35Q645.33-109.35 639.53-115.35Q633.74-121.34 633.74-130.08L633.74-130.08Q633.74-138.82 639.53-144.82Q645.33-150.81 654.07-150.81L654.07-150.81Q663.01-150.81 668.7-144.82Q674.39-138.82 674.39-130.08L674.39-130.08Q674.39-121.34 668.7-115.35Q663.01-109.35 654.07-109.35Z";

/** The full name, ending in the bubble "u". Letters take the text colour; the mango "u" is for dark grounds. */
export function Wordmark() {
  return (
    <svg viewBox="9 11 813 198" aria-hidden="true">
      <path transform="translate(0 162)" d={MENSAJ} fill="currentColor" />
      <path transform="translate(670.6 33.0) scale(0.8065)" d={BUBBLE_U} fill="#ffb627" />
    </svg>
  );
}

const SEAL_PATH = (() => {
  const teeth = 14;
  const point = (i: number, r: number) => {
    const a = (Math.PI * i) / teeth;
    return `${(50 + r * Math.sin(a)).toFixed(2)} ${(50 - r * Math.cos(a)).toFixed(2)}`;
  };
  let d = `M${point(1, 41)}`;
  for (let i = 1; i <= teeth; i++) d += `Q${point(2 * i, 54)} ${point(2 * i + 1, 41)}`;
  return `${d}Z`;
})();

/** Scalloped seal shown next to every verified organization or account. */
export function Seal({ label }: { label?: string }) {
  return (
    <svg
      className="sello"
      viewBox="0 0 100 100"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={SEAL_PATH} fill="#ffb627" />
      <path
        d="m30 52 14 14 27-30"
        fill="none"
        stroke="#12282a"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const line = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export const ChatIcon = () => (
  <svg {...line}>
    <path d="M4 19.5l1.4-4.2A8 8 0 1 1 8.7 18.6z" />
  </svg>
);
export const PhoneIcon = () => (
  <svg {...line}>
    <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
    <path d="M11 18h2" />
  </svg>
);
export const BackIcon = () => (
  <svg {...line}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const CloseIcon = () => (
  <svg {...line}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const PlusIcon = () => (
  <svg {...line}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const ReplyIcon = () => (
  <svg {...line}>
    <path d="M9 7l-5 5 5 5M4 12h10a6 6 0 0 1 6 6" />
  </svg>
);
export const ClockIcon = () => (
  <svg {...line}>
    <circle cx="12" cy="12" r="8.500" />
    <path d="M12 7.500V12l3 2" />
  </svg>
);
/** A stopwatch: disappearing messages. */
export const TimerIcon = () => (
  <svg {...line}>
    <circle cx="12" cy="13.500" r="7.500" />
    <path d="M10 3h4M12 3v3M12 13.500l3-3" />
  </svg>
);
export const StarIcon = () => (
  <svg {...line}>
    <path d="M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.800z" />
  </svg>
);
export const SmileIcon = () => (
  <svg {...line}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8 14.500a4.800 4.800 0 0 0 8 0M9 9.500v.010M15 9.500v.010" />
  </svg>
);
export const SendIcon = () => (
  <svg {...line}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
export const ChevronIcon = () => (
  <svg {...line}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);
export const SunIcon = () => (
  <svg {...line}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.500v2M12 19.500v2M4.600 4.600l1.400 1.400M18 18l1.400 1.400M2.500 12h2M19.500 12h2M4.600 19.400 6 18M18 6l1.400-1.400" />
  </svg>
);
export const MoonIcon = () => (
  <svg {...line}>
    <path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z" />
  </svg>
);
/** A screen: whatever the system says. */
export const MonitorIcon = () => (
  <svg {...line}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
);
export const SearchIcon = () => (
  <svg {...line}>
    <circle cx="11" cy="11" r="6.500" />
    <path d="M16 16l4.500 4.500" />
  </svg>
);
export const GearIcon = () => (
  <svg {...line}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </svg>
);
export const CheckIcon = () => (
  <svg {...line}>
    <path d="M5 12.500l4.500 4.500L19 7.500" />
  </svg>
);
export const CopyIcon = () => (
  <svg {...line}>
    <rect x="8.500" y="8.500" width="11" height="11" rx="2.500" />
    <path d="M15.500 8.500V7A2.500 2.500 0 0 0 13 4.500H7A2.500 2.500 0 0 0 4.500 7v6A2.500 2.500 0 0 0 7 15.500h1.500" />
  </svg>
);
export const ForwardIcon = () => (
  <svg {...line}>
    <path d="M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6" />
  </svg>
);
export const EditIcon = () => (
  <svg {...line}>
    <path d="M4.500 19.500l1-4.500L16 4.500l3.500 3.500L9 18.500zM13.500 7l3.500 3.500" />
  </svg>
);
export const TrashIcon = () => (
  <svg {...line}>
    <path d="M4.500 7h15M9 7V4.500h6V7M6.500 7l1 12.500h9l1-12.500M10.500 11v5M13.500 11v5" />
  </svg>
);
export const MicIcon = () => (
  <svg {...line}>
    <rect x="9" y="3.500" width="6" height="11" rx="3" />
    <path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v2.500" />
  </svg>
);
export const PlayIcon = () => (
  <svg {...line} fill="currentColor">
    <path d="M8 5.500v13l10.500-6.500z" />
  </svg>
);
export const PauseIcon = () => (
  <svg {...line} strokeWidth={4}>
    <path d="M8.500 6.500v11M15.500 6.500v11" />
  </svg>
);
export const FileIcon = () => (
  <svg {...line}>
    <path d="M13.500 3.500h-6A2 2 0 0 0 5.500 5.500v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.500zM13.500 3.500v5h5M9 13h6M9 16.500h4" />
  </svg>
);
export const DownloadIcon = () => (
  <svg {...line}>
    <path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14" />
  </svg>
);
export const PinIcon = () => (
  <svg {...line}>
    <path d="M9 4h6M10 4v5.500L7 13v1.500h10V13l-3-3.500V4M12 14.500V20" />
  </svg>
);
export const BellOffIcon = () => (
  <svg {...line}>
    <path d="M6 16.500V11a6 6 0 0 1 9.500-4.900M18 10v6.500M4.500 16.500h15M10 19.500a2 2 0 0 0 4 0M4 4l16 16" />
  </svg>
);
export const ArchiveIcon = () => (
  <svg {...line}>
    <path d="M3.500 5h17v4h-17zM5 9v8.500A1.500 1.500 0 0 0 6.500 19h11a1.500 1.500 0 0 0 1.500-1.500V9M10 13h4" />
  </svg>
);
export const MoreIcon = () => (
  <svg {...line}>
    <path d="M12 5.500v.010M12 12v.010M12 18.500v.010" strokeWidth="3" />
  </svg>
);
export const BlockIcon = () => (
  <svg {...line}>
    <circle cx="12" cy="12" r="8" />
    <path d="M6.500 6.500l11 11" />
  </svg>
);
export const FlagIcon = () => (
  <svg {...line}>
    <path d="M6 20.500V4.500M6 5h11l-2 4 2 4H6" />
  </svg>
);
export const InfoIcon = () => (
  <svg {...line}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);
export const MapPinIcon = () => (
  <svg {...line}>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);
export const UserIcon = () => (
  <svg {...line}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);
export const PollIcon = () => (
  <svg {...line}>
    <path d="M5 20V10M12 20V4M19 20v-7" />
  </svg>
);
export const ListIcon = () => (
  <svg {...line}>
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </svg>
);
export const TagIcon = () => (
  <svg {...line}>
    <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01" />
  </svg>
);
export const AttachIcon = () => (
  <svg {...line}>
    <path d="M20 11.500l-8.200 8.200a5 5 0 0 1-7.100-7.100l8.500-8.500a3.300 3.300 0 0 1 4.700 4.700l-8.400 8.400a1.700 1.700 0 0 1-2.400-2.400l7.700-7.700" />
  </svg>
);

/** One tick = sent, two = delivered; the caller colours two ticks as read. */
export function Ticks({ double }: { double: boolean }) {
  return (
    <svg {...line} viewBox="0 0 18 12">
      <path d={double ? "M1 6.500l3.500 3.500L11 2.500M8 9l1 1 7-7.500" : "M4 6.500L7.500 10 14 2.500"} />
    </svg>
  );
}
