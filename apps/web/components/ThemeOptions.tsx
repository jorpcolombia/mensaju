"use client";

import { useEffect, useState } from "react";
import type { Text } from "../lib/i18n";
import { chooseTheme, readThemeChoice, type ThemeChoice } from "../lib/theme";
import { useT } from "./I18n";

const CHOICES: { choice: ThemeChoice; label: Text }[] = [
  { choice: "light", label: "Claro" },
  { choice: "dark", label: "Oscuro" },
  { choice: "system", label: "Como el dispositivo" },
];

/** Light, dark or as the device, in the account's options. Applies at once. */
export function ThemeOptions() {
  const t = useT();
  const [choice, setChoice] = useState<ThemeChoice>("light");
  // The cookie is only read in the browser, so the first render matches the server's.
  useEffect(() => setChoice(readThemeChoice()), []);
  return (
    <fieldset className="opciones tres">
      <legend>{t("Tema")}</legend>
      {CHOICES.map(({ choice: option, label }) => (
        <label key={option}>
          <input
            type="radio"
            name="tema"
            checked={option === choice}
            onChange={() => {
              chooseTheme(option);
              setChoice(option);
            }}
          />
          {t(label)}
        </label>
      ))}
    </fieldset>
  );
}
