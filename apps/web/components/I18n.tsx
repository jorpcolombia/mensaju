"use client";

import type { Language } from "@messages/shared-types";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { translator, type Dictionary, type T } from "../lib/i18n";

const Context = createContext<T>(translator("es", null));

/** Only the dictionary in use reaches the browser, from the layout. */
export function I18nProvider({
  language,
  dictionary,
  children,
}: {
  language: Language;
  dictionary: Dictionary | null;
  children: ReactNode;
}) {
  // The layout sends a new, equal dictionary whenever it is read again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(() => translator(language, dictionary), [language]);
  return <Context.Provider value={t}>{children}</Context.Provider>;
}

/** The translator for client components. It stays the same until the language changes. */
export const useT = () => useContext(Context);
