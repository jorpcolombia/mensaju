import {
  DEFAULT_LANGUAGE,
  isLanguage,
  LANGUAGE_COOKIE,
  preferredLanguage,
  type Language,
} from "@messages/shared-types";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { translator, type Dictionary } from "./i18n";
import { en } from "./texts/en";
import { enServer } from "./texts/en.server";
import { pt } from "./texts/pt";
import { ptServer } from "./texts/pt.server";

/** What client components may show: the only part that reaches the browser (see app/layout.tsx). */
const CLIENT: Record<Language, Dictionary | null> = { es: null, en, pt };
/** Everything, for server components. */
const ALL: Record<Language, Dictionary | null> = {
  es: null,
  en: { ...en, ...enServer },
  pt: { ...pt, ...ptServer },
};
/** The dictionary for the browser: without the texts only server components show. */
export const dictionaryOf = (language: Language) => CLIENT[language];

/** The one already decided in this browser: chosen by the person, or that of their account. */
export const getChosenLanguage = cache(async (): Promise<Language | undefined> => {
  const value = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  return isLanguage(value) ? value : undefined;
});

/** What to show this request in: the one already decided, or the one the browser asks for. */
export const getLanguage = cache(
  async (): Promise<Language> =>
    (await getChosenLanguage()) ?? preferredLanguage((await headers()).get("accept-language")) ?? DEFAULT_LANGUAGE,
);

/** The translator for server components. Client ones use `useT`. */
export const getT = cache(async () => {
  const language = await getLanguage();
  return translator(language, ALL[language]);
});
