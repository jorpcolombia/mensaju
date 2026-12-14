"use client";

import { LANGUAGE_COOKIE, type Language, type MeResponse } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";
import { useT } from "../components/I18n";
import { inScope, useScope } from "./scope";

const YEAR = 365 * 24 * 60 * 60;
const ACCOUNT_KEY = "messages.accountLanguage";

const isDecided = () => document.cookie.split("; ").some((cookie) => cookie.startsWith(`${LANGUAGE_COOKIE}=`));

/** Keeps the language in a cookie, where our server also reads it to write to the person in it. */
function keep(language: Language) {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${YEAR}; samesite=lax`;
}

/** Changes the language of the whole app, without losing what is on screen. */
export function useSetLanguage() {
  const router = useRouter();
  return useCallback(
    (language: Language) => {
      keep(language);
      router.refresh();
    },
    [router],
  );
}

/** Decides the language in a browser where nobody has, e.g. that of the account whose link was opened. */
export function useFirstLanguage(language: Language) {
  const setLanguage = useSetLanguage();
  useEffect(() => {
    if (!isDecided()) setLanguage(language);
  }, [language, setLanguage]);
}

/**
 * Shows the app in the language of the account in use. It is applied once, when the account speaks
 * another than the previous one: whoever then picks their own from the menu keeps it.
 */
export function useAccountLanguage(me: MeResponse | null) {
  const { language: current } = useT();
  const setLanguage = useSetLanguage();
  const scope = useScope(me);
  const languages = new Set(me?.accounts.filter((account) => inScope(scope, account)).map((a) => a.language));
  // Several accounts at once only have a say when they agree.
  const [language] = languages.size === 1 ? languages : [];
  const known = Boolean(me);
  const last = me?.user.language;

  useEffect(() => {
    if (!known) return;
    const decided = isDecided();
    let applied: string;
    try {
      applied = window.localStorage.getItem(ACCOUNT_KEY) ?? "";
      if (language) window.localStorage.setItem(ACCOUNT_KEY, language);
    } catch {
      // Private mode: only a browser where nothing has been decided follows the account.
      applied = (decided && language) || "";
    }
    // In a new browser, the one they last used somewhere else goes first.
    const next = (!decided && last) || (language !== applied && language) || current;
    if (next !== current) setLanguage(next);
    else if (!decided) keep(current);
    // Only a change of account, or of its language, should change that of the app.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known, language]);
}
