"use client";

import { useState } from "react";
import { Avatar } from "./Avatar";
import { useT } from "./I18n";

/** Profile photo with its upload and remove actions, for an account or an organization. */
export function PhotoField({
  name,
  url,
  inherited,
  hint,
  onUpload,
  onRemove,
}: {
  name: string;
  url?: string;
  /** The photo shown is the organization's, so there is nothing of its own to remove. */
  inherited?: boolean;
  hint: string;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const own = Boolean(url) && !inherited;

  async function during(action: Promise<void>) {
    setBusy(true);
    try {
      await action;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="foto">
      <Avatar name={name} url={url} large />
      <label className="btn small" aria-disabled={busy}>
        {busy ? t("Guardando…") : own ? t("Cambiar foto") : t("Subir foto")}
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void during(onUpload(file));
          }}
        />
      </label>
      {own && (
        <button type="button" className="link-btn" disabled={busy} onClick={() => void during(onRemove())}>
          {t("Quitar foto")}
        </button>
      )}
      <small className="muted">{hint}</small>
    </div>
  );
}
