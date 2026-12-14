export const LANGUAGES = ["es", "en", "pt"] as const;
/** What the app, its emails and its notifications can be shown in. */
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "es";
/** Where the web app keeps the language it is shown in. The API reads it from there too. */
export const LANGUAGE_COOKIE = "lang";
/** How each one writes dates and numbers. */
export const LOCALES: Record<Language, string> = { es: "es-CO", en: "en-US", pt: "pt-BR" };

export const isLanguage = (value: unknown): value is Language => LANGUAGES.includes(value as Language);

/** The first one we have among those of an Accept-Language header, which lists them by preference. */
export function preferredLanguage(acceptLanguage: string | null | undefined): Language | undefined {
  return (acceptLanguage ?? "")
    .split(",")
    .map((part) => part.trim().slice(0, 2).toLowerCase())
    .find(isLanguage);
}
