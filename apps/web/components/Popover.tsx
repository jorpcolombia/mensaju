"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

const GAP = 6;
const MARGIN = 8;

/** A floating panel next to `anchor`, wherever it fits on screen. Takes the focus and gives it back. */
export function Popover({
  anchor,
  align,
  label,
  onClose,
  children,
}: {
  anchor: HTMLElement;
  align: "left" | "right";
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => {
    const el = ref.current!;
    const place = () => {
      const at = anchor.getBoundingClientRect();
      const { width, height } = el.getBoundingClientRect();
      const above = at.top - height - GAP;
      const top = above >= MARGIN ? above : at.bottom + GAP;
      const left = align === "right" ? at.right - width : at.left;
      const clamp = (value: number, size: number, room: number) =>
        Math.max(MARGIN, Math.min(value, room - size - MARGIN));
      el.style.top = `${clamp(top, height, window.innerHeight)}px`;
      el.style.left = `${clamp(left, width, window.innerWidth)}px`;
    };
    place();
    // Its content can change size, e.g. when all the emojis replace the first few.
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [anchor, align]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.querySelector("button")?.focus({ preventScroll: true });

    const close = () => closeRef.current();
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Only this closes, not a panel that may be open below.
      e.stopPropagation();
      close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", close);
      // Unless closing it moved the focus on purpose, e.g. to write a reply.
      if (!document.activeElement || document.activeElement === document.body) {
        before?.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div ref={ref} className="flotante" role="dialog" aria-label={label}>
      {children}
    </div>
  );
}
