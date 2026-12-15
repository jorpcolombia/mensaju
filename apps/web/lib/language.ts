"use client";

import { LANGUAGE_COOKIE, type Language, type MeResponse } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";
import { useT } from "../components/I18n";
import { inScope, useScope } from "./scope";

const YEAR = 365 * 24 * 60 * 60;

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
 * Once signed in, the language is not chosen on each page: it is that of the organization or account in
 * use, as set in its settings (an account without one speaks its organization's). With all accounts in
 * use it only changes when those that have one agree. Without any, the one they last used goes first.
 */
export function useAccountLanguage(me: MeResponse | null) {
  const { language: current } = useT();
  const setLanguage = useSetLanguage();
  const scope = useScope(me);
  const organizations = new Map(me?.memberships.map((m) => [m.organization.id, m.organization.language]));
  const languages = new Set(
    (me?.accounts ?? [])
      .filter((account) => inScope(scope, account))
      .flatMap((a) => a.language ?? (a.organizationId && organizations.get(a.organizationId)) ?? []),
  );
  const chosen = scope?.type === "organization" ? organizations.get(scope.id) : undefined;
  const wanted = chosen ?? (languages.size === 1 ? [...languages][0] : undefined);
  const known = Boolean(me);
  const last = me?.user.language;

  useEffect(() => {
    if (!known) return;
    const next = wanted ?? ((!isDecided() && last) || current);
    if (next && next !== current) setLanguage(next);
    else if (!isDecided()) keep(current);
  }, [known, wanted, last, current, setLanguage]);
}
