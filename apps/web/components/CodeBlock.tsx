"use client";

import { useState, useSyncExternalStore } from "react";

import { useT } from "./I18n";

const noop = () => () => {};

/** Code to copy. `{API}` becomes the address of the API on the site being visited, and TU_CLAVE is translated. */
export function CodeBlock({ label, children }: { label: string; children: string }) {
  const t = useT();
  const origin = useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  const code = children.trim().replaceAll("{API}", `${origin}/api`).replaceAll("TU_CLAVE", t("TU_CLAVE"));

  return (
    <figure className="codigo-bloque">
      <figcaption>
        {label}
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          <span aria-live="polite">{copied ? t("Copiado") : t("Copiar")}</span>
        </button>
      </figcaption>
      {/* Focusable so long lines can be scrolled with the keyboard. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must take the focus to scroll with the keyboard */}
      <pre tabIndex={0} aria-label={label}>
        <code>{code}</code>
      </pre>
    </figure>
  );
}
