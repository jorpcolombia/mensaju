import { LANGUAGES, LOCALES, type Language } from "@messages/shared-types";
import { createElement, Fragment, type ReactNode } from "react";
import type { en } from "./texts/en";
import type { enServer } from "./texts/en.server";

/** A text that client components show: it reaches the browser in the dictionary of `I18nProvider`. */
export type ClientText = keyof typeof en;
/** A text only server components show (`lib/texts/en.server.ts`); it never reaches the browser. */
export type ServerText = keyof typeof enServer;
/** A text of the app, as it is written in the code: in Spanish. TypeScript asks for its translations in `lib/texts`. */
export type Text = ClientText | ServerText;
/** A language's translations: all of them on the server, the client ones in the browser. */
export type Dictionary = Partial<Record<Text, string>>;

/** Puts a text in the reader's language. `{0}`, `{1}`… are replaced by the values, in order. */
export interface T {
  (text: Text, ...values: (string | number)[]): string;
  /** The same, when a value is an element: a link, code, something in bold. */
  rich(text: Text, ...values: ReactNode[]): ReactNode;
  language: Language;
  /** How this language writes dates and numbers. */
  locale: string;
}

/** Spanish needs no dictionary. */
export function translator(language: Language, dictionary: Dictionary | null): T {
  const find = (text: Text): string => dictionary?.[text] ?? text;
  const translate = (text: Text, ...values: (string | number)[]) =>
    find(text).replace(/\{(\d+)\}/g, (_, i: string) => String(values[Number(i)]));
  return Object.assign(translate, {
    rich: (text: Text, ...values: ReactNode[]) =>
      find(text)
        .split(/\{(\d+)\}/)
        .map((part, i) => (i % 2 ? createElement(Fragment, { key: i }, values[Number(part)]) : part)),
    language,
    locale: LOCALES[language],
  });
}

export const LANGUAGE_NAMES: Record<Language, string> = { es: "Español", en: "English", pt: "Português" };
/** The country whose flag stands for each one. */
export const LANGUAGE_COUNTRIES: Record<Language, string> = { es: "ES", en: "US", pt: "BR" };

/** The languages as options of a SearchSelect, each written in its own. */
export const LANGUAGE_OPTIONS = LANGUAGES.map((value) => ({
  value,
  label: LANGUAGE_NAMES[value],
  flag: LANGUAGE_COUNTRIES[value],
}));
