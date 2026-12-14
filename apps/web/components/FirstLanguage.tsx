"use client";

import type { Language } from "@messages/shared-types";
import { useFirstLanguage } from "../lib/language";

/** Keeps the language of a page opened from a link for the ones that come after it. */
export function FirstLanguage({ language }: { language: Language }) {
  useFirstLanguage(language);
  return null;
}
