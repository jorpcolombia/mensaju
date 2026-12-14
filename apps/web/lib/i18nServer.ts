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
import { pt } from "./texts/pt";

const DICTIONARIES: Record<Language, Dictionary | null> = { es: null, en, pt };
export const dictionaryOf = (language: Language) => DICTIONARIES[language];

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
  return translator(language, dictionaryOf(language));
});
