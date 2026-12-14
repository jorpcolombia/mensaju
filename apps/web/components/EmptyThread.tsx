"use client";

import type { Text } from "../lib/i18n";
import { Logo } from "./Icons";
import { useT } from "./I18n";

/** Fills the right pane while no conversation is open (desktop only). */
export function EmptyThread({ hint }: { hint: Text }) {
  const t = useT();
  return (
    <div className="lienzo-vacio">
      <Logo />
      <h2>{t("Elige una conversación")}</h2>
      <p className="muted">{t(hint)}</p>
    </div>
  );
}
