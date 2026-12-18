"use client";

import { useEffect, useState } from "react";
import type { Text } from "../lib/i18n";
import { chooseTheme, readThemeChoice, type ThemeChoice } from "../lib/theme";
import { useT } from "./I18n";
import { MonitorIcon, MoonIcon, SunIcon } from "./Icons";
import { Popover } from "./Popover";

const CHOICES: { choice: ThemeChoice; label: Text; Icon: () => React.JSX.Element }[] = [
  { choice: "light", label: "Claro", Icon: SunIcon },
  { choice: "dark", label: "Oscuro", Icon: MoonIcon },
  { choice: "system", label: "Como el sistema", Icon: MonitorIcon },
];

/** Where anyone chooses light or dark, in every top bar beside the language. */
export function ThemeMenu() {
  const t = useT();
  const [choice, setChoice] = useState<ThemeChoice>("system");
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  // The cookie is only read in the browser, so the first render matches the server's.
  useEffect(() => setChoice(readThemeChoice()), []);
  const current = CHOICES.find((c) => c.choice === choice)!;
  return (
    <>
      <button
        type="button"
        className="tema"
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        aria-label={t("Tema: {0}", t(current.label))}
        title={t("Tema: {0}", t(current.label))}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
      >
        <current.Icon />
      </button>
      {anchor && (
        <Popover anchor={anchor} align="right" label={t("Tema")} onClose={() => setAnchor(null)}>
          <div className="idiomas">
            {CHOICES.map(({ choice: option, label, Icon }) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === choice}
                onClick={() => {
                  setAnchor(null);
                  chooseTheme(option);
                  setChoice(option);
                }}
              >
                <Icon /> {t(label)}
              </button>
            ))}
          </div>
        </Popover>
      )}
    </>
  );
}
