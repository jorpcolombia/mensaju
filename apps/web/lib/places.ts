import { COUNTRY_TIME_ZONES, TIME_ZONES } from "@messages/shared-types";

export interface Option {
  value: string;
  label: string;
  /** Smaller, next to the label; it can be searched for too. */
  detail?: string;
}

const countryNames = new Intl.DisplayNames("es", { type: "region" });
export const countryName = (code: string) => countryNames.of(code) ?? code;

const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label, "es");

let countries: Option[] | undefined;
export function countryOptions(): Option[] {
  return (countries ??= Object.keys(COUNTRY_TIME_ZONES)
    .map((code) => ({ value: code, label: countryName(code) }))
    .sort(byLabel));
}

/** Cities whose name in the zone is in English, without accents or out of use. */
const CITIES: Record<string, string> = {
  "America/Argentina/Tucuman": "Tucumán",
  "America/Asuncion": "Asunción",
  "America/Belem": "Belém",
  "America/Bogota": "Bogotá",
  "America/Cancun": "Cancún",
  "America/Cayman": "Islas Caimán",
  "America/Cordoba": "Córdoba",
  "America/Curacao": "Curazao",
  "America/Havana": "La Habana",
  "America/Los_Angeles": "Los Ángeles",
  "America/Mazatlan": "Mazatlán",
  "America/Merida": "Mérida",
  "America/Mexico_City": "Ciudad de México",
  "America/New_York": "Nueva York",
  "America/Panama": "Panamá",
  "America/Port-au-Prince": "Puerto Príncipe",
  "America/Santo_Domingo": "Santo Domingo",
  "America/Sao_Paulo": "São Paulo",
  "Asia/Calcutta": "Kolkata",
  "Asia/Jerusalem": "Jerusalén",
  "Asia/Katmandu": "Katmandú",
  "Asia/Rangoon": "Yangón",
  "Asia/Saigon": "Ciudad Ho Chi Minh",
  "Asia/Seoul": "Seúl",
  "Asia/Singapore": "Singapur",
  "Asia/Tokyo": "Tokio",
  "Atlantic/Canary": "Canarias",
  "Europe/Athens": "Atenas",
  "Europe/Berlin": "Berlín",
  "Europe/Brussels": "Bruselas",
  "Europe/Kiev": "Kiev",
  "Europe/Lisbon": "Lisboa",
  "Europe/London": "Londres",
  "Europe/Moscow": "Moscú",
  "Europe/Paris": "París",
  "Europe/Rome": "Roma",
  "Europe/Stockholm": "Estocolmo",
  "Europe/Vienna": "Viena",
  "Europe/Warsaw": "Varsovia",
  "Pacific/Easter": "Isla de Pascua",
  "Pacific/Galapagos": "Galápagos",
};
const cityName = (zone: string) => CITIES[zone] ?? zone.slice(zone.lastIndexOf("/") + 1).replaceAll("_", " ");

function zonePart(timeZone: string, timeZoneName: "longGeneric" | "shortOffset"): string {
  return (
    new Intl.DateTimeFormat("es", { timeZone, timeZoneName })
      .formatToParts()
      .find((part) => part.type === "timeZoneName")?.value ?? ""
  );
}

const zones = new Map<string, Option>();
function zoneOption(zone: string): Option {
  let option = zones.get(zone);
  if (!option) {
    const detail = [...new Set([zonePart(zone, "longGeneric"), zonePart(zone, "shortOffset")])].join(", ");
    option = { value: zone, label: cityName(zone), detail };
    zones.set(zone, option);
  }
  return option;
}

/** Those of the country first. */
export function timeZoneOptions(country: string | null): Option[] {
  const own = (country && COUNTRY_TIME_ZONES[country]) || [];
  const rest = TIME_ZONES.filter((zone) => !own.includes(zone));
  return [own, rest].flatMap((list) => list.map(zoneOption).sort(byLabel));
}

/** The only one of the country, or the one this device uses when it is there. */
export function likelyTimeZone(country: string): string | null {
  const own = COUNTRY_TIME_ZONES[country] ?? [];
  if (own.length === 1) return own[0]!;
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return own.includes(here) ? here : null;
}

/** The time in a zone, or null when it is the same as here. */
export function timeThere(timeZone: string): string | null {
  const now = new Date();
  const time = (zone?: string) =>
    now.toLocaleString("es-CO", { timeZone: zone, weekday: "short", hour: "numeric", minute: "2-digit" });
  if (time(timeZone) === time()) return null;
  return now.toLocaleTimeString("es-CO", { timeZone, hour: "numeric", minute: "2-digit" });
}
