"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/** Code to copy. `{API}` becomes the address of the API on the site being visited. */
export function CodeBlock({ label, children }: { label: string; children: string }) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const code = children.trim().replaceAll("{API}", `${origin}/api`);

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
          <span aria-live="polite">{copied ? "Copiado" : "Copiar"}</span>
        </button>
      </figcaption>
      {/* Focusable so long lines can be scrolled with the keyboard. */}
      <pre tabIndex={0} aria-label={label}>
        <code>{code}</code>
      </pre>
    </figure>
  );
}
