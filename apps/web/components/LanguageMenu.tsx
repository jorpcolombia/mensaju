"use client";

import { LANGUAGES } from "@messages/shared-types";
import { useState } from "react";
import { LANGUAGE_COUNTRIES, LANGUAGE_NAMES } from "../lib/i18n";
import { useSetLanguage } from "../lib/language";
import { Flag } from "./Flag";
import { useT } from "./I18n";
import { ChevronIcon } from "./Icons";
import { Popover } from "./Popover";

/** Where anyone chooses the language of the app, each one written in its own. */
export function LanguageMenu() {
  const t = useT();
  const setLanguage = useSetLanguage();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button
        type="button"
        className="idioma"
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        aria-label={t("Idioma: {0}", LANGUAGE_NAMES[t.language])}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
      >
        <Flag country={LANGUAGE_COUNTRIES[t.language]} />
        <span className="idioma-nombre">{LANGUAGE_NAMES[t.language]}</span>
        <ChevronIcon />
      </button>
      {anchor && (
        <Popover anchor={anchor} align="right" label={t("Idioma")} onClose={() => setAnchor(null)}>
          <div className="idiomas">
            {LANGUAGES.map((language) => (
              <button
                key={language}
                type="button"
                lang={language}
                aria-pressed={language === t.language}
                onClick={() => {
                  setAnchor(null);
                  setLanguage(language);
                }}
              >
                <Flag country={LANGUAGE_COUNTRIES[language]} /> {LANGUAGE_NAMES[language]}
              </button>
            ))}
          </div>
        </Popover>
      )}
    </>
  );
}
