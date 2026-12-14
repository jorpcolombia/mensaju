"use client";

import { MAX_WEBSITES } from "@messages/shared-types";
import { useT } from "../I18n";

/** The web addresses of a profile. One empty box is always there to write the first. */
export function WebsitesField({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const t = useT();
  const shown = value.length ? value : [""];
  return (
    <fieldset className="sitios">
      <legend>{t("Sitios web")}</legend>
      {shown.map((url, i) => (
        <div className="row" key={i}>
          <input
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={2048}
            placeholder="miempresa.com"
            aria-label={t("Sitio web {0}", i + 1)}
            value={url}
            onChange={(e) => onChange(shown.map((other, at) => (at === i ? e.target.value : other)))}
          />
          {value.length > 0 && (
            <button
              type="button"
              className="btn small"
              aria-label={t("Quitar el sitio web {0}", i + 1)}
              onClick={() => onChange(value.filter((_, at) => at !== i))}
            >
              {t("Quitar")}
            </button>
          )}
        </div>
      ))}
      {shown.length < MAX_WEBSITES && shown.at(-1)!.trim() && (
        <button type="button" className="btn small" onClick={() => onChange([...shown, ""])}>
          {t("Agregar otro sitio web")}
        </button>
      )}
      <small>{t("Hasta {0}. Tus clientes los ven en tu enlace.", MAX_WEBSITES)}</small>
    </fieldset>
  );
}

/** What was written, without the boxes left empty. */
export const filledWebsites = (websites: string[]) => websites.map((url) => url.trim()).filter(Boolean);
