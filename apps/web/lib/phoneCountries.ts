import { COUNTRY_TIME_ZONES } from "@messages/shared-types";
import type { T } from "./i18n";

/**
 * Calling codes of the countries offered in the phone field, so nobody has to know theirs. Someone
 * from elsewhere can still type the whole number, starting with +.
 */
const CALLING_CODES: Record<string, string> = {
  AR: "54", BO: "591", BR: "55", CA: "1", CL: "56", CO: "57", CR: "506", CU: "53", DE: "49",
  DO: "1", EC: "593", ES: "34", FR: "33", GB: "44", GT: "502", HN: "504", IT: "39", MX: "52",
  NI: "505", PA: "507", PE: "51", PR: "1", PT: "351", PY: "595", SV: "503", US: "1", UY: "598",
  VE: "58",
};

export interface PhoneCountry {
  code: string;
  name: string;
  callingCode: string;
}

export function phoneCountries(t: T): PhoneCountry[] {
  const names = new Intl.DisplayNames(t.language, { type: "region" });
  const { compare } = new Intl.Collator(t.language);
  return Object.entries(CALLING_CODES)
    .map(([code, callingCode]) => ({ code, callingCode, name: names.of(code) ?? code }))
    .sort((a, b) => compare(a.name, b.name));
}

/** The country of the device's time zone, else its language's region, else Colombia. */
export function guessPhoneCountry(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const byZone = Object.keys(CALLING_CODES).find((code) => COUNTRY_TIME_ZONES[code]?.includes(zone));
    if (byZone) return byZone;
    const region = new Intl.Locale(navigator.language).maximize().region;
    if (region && CALLING_CODES[region]) return region;
  } catch {
    // Old browsers: the default is fine.
  }
  return "CO";
}

/**
 * The number in international form. What starts with + (or 00) already has its country; otherwise
 * the chosen one goes in front, without the 0 some countries dial before local numbers.
 */
export function internationalNumber(typed: string, country: string): string | null {
  const text = typed.trim();
  const digits = text.replace(/\D/g, "");
  if (!digits) return null;
  if (text.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  const callingCode = CALLING_CODES[country];
  if (!callingCode) return null;
  // Pasted with its country already, without the +: longer than any local number there.
  if (digits.startsWith(callingCode) && digits.length >= callingCode.length + 10) return `+${digits}`;
  return `+${callingCode}${digits.replace(/^0+/, "")}`;
}
