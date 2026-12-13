/** The Mensaju mark: a message bubble whose "u" smiles and whose "j" dot is mango. */
export function Logo() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M12 3h16a10 10 0 0 1 10 10v11a10 10 0 0 1-10 10H15L4 38c-1 .4-2-.4-2-1.400V13A10 10 0 0 1 12 3Z" fill="#fff" />
      <path d="M11.500 15.500v3.500a8.500 8.500 0 0 0 17 0v-.5" fill="none" stroke="#0f3d3e" strokeWidth="4.600" strokeLinecap="round" />
      <circle cx="28.500" cy="11.500" r="3.200" fill="#ffb627" />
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
    <svg className="sello" viewBox="0 0 100 100" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={SEAL_PATH} fill="#ffb627" />
      <path d="m30 52 14 14 27-30" fill="none" stroke="#12282a" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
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

export const BackIcon = () => <svg {...line}><path d="M15 5l-7 7 7 7" /></svg>;
export const CloseIcon = () => <svg {...line}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const SendIcon = () => <svg {...line}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const AttachIcon = () => (
  <svg {...line}><path d="M20 11.500l-8.200 8.200a5 5 0 0 1-7.100-7.100l8.500-8.500a3.300 3.300 0 0 1 4.700 4.700l-8.400 8.400a1.700 1.700 0 0 1-2.400-2.400l7.700-7.700" /></svg>
);

/** One tick = sent, two = delivered; the caller colours two ticks as read. */
export function Ticks({ double }: { double: boolean }) {
  return (
    <svg {...line} viewBox="0 0 18 12">
      <path d={double ? "M1 6.500l3.500 3.500L11 2.500M8 9l1 1 7-7.500" : "M4 6.500L7.500 10 14 2.500"} />
    </svg>
  );
}
