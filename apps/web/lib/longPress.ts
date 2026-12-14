import { useRef, type MouseEvent, type PointerEvent } from "react";

const LONG_PRESS_MS = 450;

/** With a finger there is no pointer to hover, so options open by holding. Spread on the element held. */
export function useLongPress(onLongPress: (element: HTMLElement) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touching = useRef(false);
  const held = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      cancel();
      held.current = false;
      touching.current = e.pointerType !== "mouse";
      const element = e.currentTarget;
      if (!touching.current) return;
      timer.current = setTimeout(() => {
        held.current = true;
        onLongPress(element);
      }, LONG_PRESS_MS);
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    /** Lifting the finger must not also press what is under it. */
    onClickCapture(e: MouseEvent) {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onContextMenu(e: MouseEvent) {
      if (touching.current) e.preventDefault();
    },
  };
}
