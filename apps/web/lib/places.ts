import { COUNTRY_TIME_ZONES, TIME_ZONES } from "@messages/shared-types";
import type { T } from "./i18n";

export interface Option {
  value: string;
  label: string;
  /** Smaller, next to the label; it can be searched for too. */
  detail?: string;
  /** The ISO code of the country whose flag goes before the label. */
  flag?: string;
}

export const countryName = (t: T, code: string) =>
  new Intl.DisplayNames(t.language, { type: "region" }).of(code) ?? code;

export function countryOptions(t: T): Option[] {
  const names = new Intl.DisplayNames(t.language, { type: "region" });
  return Object.keys(COUNTRY_TIME_ZONES)
    .map((code) => ({ value: code, label: names.of(code) ?? code, flag: code }))
    .sort(byLabel(t));
}

const byLabel = (t: T) => {
  const { compare } = new Intl.Collator(t.language);
  return (a: Option, b: Option) => compare(a.label, b.label);
};

/** Each zone belongs to one country. */
const COUNTRY_OF_ZONE = new Map(
  Object.entries(COUNTRY_TIME_ZONES).flatMap(([country, zones]) => zones.map((zone) => [zone, country])),
);

/** Cities with a name of their own in a language, or whose zone has it without accents or out of use. */
const CITIES: Record<string, [es: string, en: string, pt: string]> = {
  "America/Argentina/Tucuman": ["Tucumán", "Tucumán", "Tucumán"],
  "America/Asuncion": ["Asunción", "Asunción", "Assunção"],
  "America/Belem": ["Belém", "Belém", "Belém"],
  "America/Bogota": ["Bogotá", "Bogotá", "Bogotá"],
  "America/Cancun": ["Cancún", "Cancún", "Cancún"],
  "America/Cayman": ["Islas Caimán", "Cayman", "Ilhas Cayman"],
  "America/Cordoba": ["Córdoba", "Córdoba", "Córdoba"],
  "America/Cuiaba": ["Cuiabá", "Cuiabá", "Cuiabá"],
  "America/Curacao": ["Curazao", "Curaçao", "Curaçao"],
  "America/Havana": ["La Habana", "Havana", "Havana"],
  "America/Los_Angeles": ["Los Ángeles", "Los Angeles", "Los Angeles"],
  "America/Maceio": ["Maceió", "Maceió", "Maceió"],
  "America/Mazatlan": ["Mazatlán", "Mazatlán", "Mazatlán"],
  "America/Merida": ["Mérida", "Mérida", "Mérida"],
  "America/Mexico_City": ["Ciudad de México", "Mexico City", "Cidade do México"],
  "America/New_York": ["Nueva York", "New York", "Nova York"],
  "America/Panama": ["Panamá", "Panama", "Panamá"],
  "America/Port-au-Prince": ["Puerto Príncipe", "Port-au-Prince", "Porto Príncipe"],
  "America/Santo_Domingo": ["Santo Domingo", "Santo Domingo", "São Domingos"],
  "America/Sao_Paulo": ["São Paulo", "São Paulo", "São Paulo"],
  "Asia/Calcutta": ["Kolkata", "Kolkata", "Calcutá"],
  "Asia/Jerusalem": ["Jerusalén", "Jerusalem", "Jerusalém"],
  "Asia/Katmandu": ["Katmandú", "Kathmandu", "Catmandu"],
  "Asia/Rangoon": ["Yangón", "Yangon", "Yangon"],
  "Asia/Saigon": ["Ciudad Ho Chi Minh", "Ho Chi Minh City", "Cidade de Ho Chi Minh"],
  "Asia/Seoul": ["Seúl", "Seoul", "Seul"],
  "Asia/Singapore": ["Singapur", "Singapore", "Singapura"],
  "Asia/Tokyo": ["Tokio", "Tokyo", "Tóquio"],
  "Atlantic/Azores": ["Azores", "Azores", "Açores"],
  "Atlantic/Canary": ["Canarias", "Canary Islands", "Canárias"],
  "Europe/Athens": ["Atenas", "Athens", "Atenas"],
  "Europe/Berlin": ["Berlín", "Berlin", "Berlim"],
  "Europe/Brussels": ["Bruselas", "Brussels", "Bruxelas"],
  "Europe/Kiev": ["Kiev", "Kyiv", "Kiev"],
  "Europe/Lisbon": ["Lisboa", "Lisbon", "Lisboa"],
  "Europe/London": ["Londres", "London", "Londres"],
  "Europe/Madrid": ["Madrid", "Madrid", "Madri"],
  "Europe/Moscow": ["Moscú", "Moscow", "Moscou"],
  "Europe/Paris": ["París", "Paris", "Paris"],
  "Europe/Rome": ["Roma", "Rome", "Roma"],
  "Europe/Stockholm": ["Estocolmo", "Stockholm", "Estocolmo"],
  "Europe/Vienna": ["Viena", "Vienna", "Viena"],
  "Europe/Warsaw": ["Varsovia", "Warsaw", "Varsóvia"],
  "Pacific/Easter": ["Isla de Pascua", "Easter Island", "Ilha de Páscoa"],
  "Pacific/Galapagos": ["Galápagos", "Galápagos", "Galápagos"],
};
const CITY_LANGUAGES = ["es", "en", "pt"] as const;
const cityName = (t: T, zone: string) =>
  CITIES[zone]?.[CITY_LANGUAGES.indexOf(t.language)] ?? zone.slice(zone.lastIndexOf("/") + 1).replaceAll("_", " ");

function zonePart(t: T, timeZone: string, timeZoneName: "longGeneric" | "shortOffset"): string {
  return (
    new Intl.DateTimeFormat(t.language, { timeZone, timeZoneName })
      .formatToParts()
      .find((part) => part.type === "timeZoneName")?.value ?? ""
  );
}

// Describing the more than 400 zones takes a noticeable moment.
const zones = new Map<string, Option>();
function zoneOption(t: T, zone: string): Option {
  const key = `${t.language}:${zone}`;
  let option = zones.get(key);
  if (!option) {
    const country = COUNTRY_OF_ZONE.get(zone);
    const parts = [
      country && countryName(t, country),
      zonePart(t, zone, "longGeneric"),
      zonePart(t, zone, "shortOffset"),
    ];
    option = {
      value: zone,
      label: cityName(t, zone),
      detail: [...new Set(parts)].filter(Boolean).join(", "),
      flag: country,
    };
    zones.set(key, option);
  }
  return option;
}

/** Those of the country first. */
export function timeZoneOptions(t: T, country: string | null): Option[] {
  const own = (country && COUNTRY_TIME_ZONES[country]) || [];
  const rest = TIME_ZONES.filter((zone) => !own.includes(zone));
  return [own, rest].flatMap((list) => list.map((zone) => zoneOption(t, zone)).sort(byLabel(t)));
}

/** The only one of the country, or the one this device uses when it is there. */
export function likelyTimeZone(country: string): string | null {
  const own = COUNTRY_TIME_ZONES[country] ?? [];
  if (own.length === 1) return own[0]!;
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return own.includes(here) ? here : null;
}

/** The time in a zone, or null when it is the same as here. */
export function timeThere(t: T, timeZone: string): string | null {
  const now = new Date();
  const time = (zone?: string) =>
    now.toLocaleString(t.locale, { timeZone: zone, weekday: "short", hour: "numeric", minute: "2-digit" });
  if (time(timeZone) === time()) return null;
  return now.toLocaleTimeString(t.locale, { timeZone, hour: "numeric", minute: "2-digit" });
}
