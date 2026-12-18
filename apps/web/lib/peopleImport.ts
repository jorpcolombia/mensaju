import type { IdentifierType, ResolveCustomerRequest } from "@messages/shared-types";
import { internationalNumber } from "./phoneCountries";

// People for a broadcast list from a spreadsheet: an Excel or CSV file, or rows copied from one and
// pasted. Whoever uses it shouldn't have to prepare anything: the columns can be in any order, with
// or without titles, and each row is one person, named by phone, email or ID document. A column
// titled as the account's own identifier (a customer code…) is kept apart: it isn't a document.

/** One row that names someone. */
export interface ImportedPerson {
  /** What to show for them: their name if the row has one, else what names them. */
  label: string;
  /** Every way the row names them; any one that matches is enough. */
  ids: ResolveCustomerRequest[];
  /** Their name, if the row has one. */
  name?: string;
  /** The account's own identifier for them, from a column titled so. */
  externalId?: string;
}

export interface ImportedPeople {
  people: ImportedPerson[];
  /** Rows with something written but nothing that names a person. */
  skipped: number;
  /** Some numbers are in columns without a title saying whether they are phones or documents. */
  bareNumbers: boolean;
}

/** What a column holds, from its title. */
type Column = IdentifierType | "name" | "externalId";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();

/**
 * Words of a column's title, in Spanish, English and Portuguese. The account's own identifier first
 * ("código de cliente", "ID cliente"), then documents: "número de cédula".
 */
const TITLES: [Column, RegExp][] = [
  [
    "externalId",
    /\b(identificador|codigo|code|referencia|ref|externo|external|interno|afiliado|matricula)\b|\bid (de )?(cliente|contacto|interno)\b|\b(customer|client|contact) id\b|\bnumero de (cliente|afiliado|socio|contrato)\b/,
  ],
  [
    "govId",
    /\b(cedula|documento|doc|identificacion|identidad|dni|cpf|rut|nit|curp|ine|pasaporte|passport|id|cc|ci|rg|ruc|nif|nie)\b/,
  ],
  ["email", /\b(correo|email|e-mail|mail|electronico)\b/],
  ["phone", /\b(tel|telefono|cel|celular|movil|whatsapp|phone|mobile|telemovel|numero|contacto|fono)\b/],
  ["name", /\b(nombre|nombres|name|nome|cliente|persona|apellidos?)\b/],
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAILS_IN = /[^\s@,;:<>()"']+@[^\s@,;:<>()"']+\.[^\s@,;:<>()"']+/g;
const NUMBERS_IN = /\+?\d[\d\s().-]{3,}\d/g;

/** A phone or a document written with the usual separators: "+57 300 123-4567", "1.020.304.050". */
function asNumber(text: string): string | null {
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  return digits.length >= 5 && digits.length <= 15 ? digits : null;
}

function columnOf(title: string): Column | null {
  const words = plain(title);
  if (!words) return null;
  return TITLES.find(([, pattern]) => pattern.test(words))?.[0] ?? null;
}

/** A cell as text; spreadsheets give numbers, dates and booleans too. */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  // A date names nobody.
  if (value instanceof Date) return "";
  return String(value).trim();
}

/**
 * Splits pasted or CSV text into rows and cells. Excel copies with tabs; a CSV may use commas or
 * semicolons (Excel in Spanish saves with ;). Quotes are honored.
 */
export function splitRows(text: string): string[][] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/);
  const sample = lines.slice(0, 20).join("\n");
  const count = (c: string) => sample.split(c).length - 1;
  const delimiter = count("\t") ? "\t" : count(";") >= count(",") && count(";") ? ";" : ",";
  // One value per line, with commas only as thousands or decimals, isn't a CSV.
  const delimited = count(delimiter) > 0;
  const rows: string[][] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    rows.push(delimited ? splitLine(line, delimiter) : [line.trim()]);
  }
  return rows;
}

function splitLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) quoted = true;
    else if (c === delimiter) {
      cells.push(cell.trim());
      cell = "";
    } else cell += c;
  }
  cells.push(cell.trim());
  return cells;
}

/**
 * The people in a sheet's rows. A first row of titles says what each column holds; without titles,
 * each cell is recognized by its look: an email, or a number. A number in a column with no title is
 * a phone or a document as `numbersAre` says, and a phone without its country code is taken to be
 * from `country`.
 */
export function findPeople(
  rows: string[][],
  options: {
    numbersAre: "phone" | "govId";
    country: string;
    /** Keep rows named only by the account's identifier, to find contacts it already has. */
    byExternalId?: boolean;
  },
): ImportedPeople {
  const filled = rows.filter((r) => r.some((c) => c.trim()));
  let columns: (Column | null)[] = [];
  let body = filled;
  const first = filled[0];
  if (first) {
    const titles = first.map(columnOf);
    const looksLikeData = first.some((c) => EMAIL.test(c.trim()) || asNumber(c.trim()));
    if (!looksLikeData && titles.some(Boolean)) {
      columns = titles;
      body = filled.slice(1);
    }
  }

  const people: ImportedPerson[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  let bareNumbers = false;
  body.forEach((row, rowIndex) => {
    const ids: ResolveCustomerRequest[] = [];
    let name = "";
    let externalId = "";
    const add = (type: IdentifierType, value: string) => {
      if (!ids.some((i) => i.type === type && i.value === value)) ids.push({ type, value });
    };
    const addNumber = (text: string, digits: string, type: "phone" | "govId") => {
      if (type === "govId") return add("govId", digits);
      const phone = internationalNumber(text, options.country);
      if (phone) add("phone", phone);
    };
    row.forEach((raw, index) => {
      const text = raw.trim();
      if (!text) return;
      const column = columns[index] ?? null;
      if (column === "name") {
        name ||= text;
        return;
      }
      if (column === "externalId") {
        externalId ||= text.slice(0, 64);
        return;
      }
      if (EMAIL.test(text)) return add("email", text.toLowerCase());
      if (column === "email") return;
      const digits = asNumber(text);
      if (column === "govId") {
        // As typed, and without dots or spaces: it may have been stored either way.
        add("govId", text);
        if (digits && digits !== text) add("govId", digits);
        return;
      }
      if (digits) {
        if (!column) bareNumbers = true;
        return addNumber(text, digits, column === "phone" ? "phone" : options.numbersAre);
      }
      if (column) return;
      // Several things in one cell, as "Ana Pérez 300 123 4567": take out what names someone.
      let rest = text;
      for (const email of text.match(EMAILS_IN) ?? []) {
        add("email", email.toLowerCase());
        rest = rest.replace(email, " ");
      }
      for (const number of rest.match(NUMBERS_IN) ?? []) {
        const found = asNumber(number.trim());
        if (!found) continue;
        bareNumbers = true;
        addNumber(number.trim(), found, options.numbersAre);
        rest = rest.replace(number, " ");
      }
      rest = rest.replace(/[\s,;:|/-]+/g, " ").trim();
      if (!name && /\p{L}/u.test(rest)) name = rest;
    });
    if (!ids.length && !(options.byExternalId && externalId)) {
      // A first row of titles we don't know names nobody, and isn't a mistake.
      if (rowIndex > 0 || columns.length) skipped++;
      return;
    }
    const key = [...ids.map((i) => `${i.type}:${i.value}`), `ref:${externalId}`].join("|");
    if (seen.has(key)) return;
    seen.add(key);
    people.push({
      label: name || ids[0]?.value || externalId,
      name: name.slice(0, 120) || undefined,
      ids,
      externalId: externalId || undefined,
    });
  });
  return { people, skipped, bareNumbers };
}

/** CSV saved by Excel on Windows is often not UTF-8 but Windows-1252: accents would break. */
export function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Why a file can't be read, for the person to fix. */
export type ReadProblem = "old_excel" | "unknown_file" | "unreadable";

/** The rows of an Excel (.xlsx) or text (.csv, .tsv, .txt) file: of its first sheet with data. */
export async function readRows(file: File): Promise<string[][] | ReadProblem> {
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".xlsx")) {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const sheets = await readXlsxFile(file);
      const sheet = sheets.find((s) => s.data.some((r) => r.some((c) => cellText(c))));
      return (sheet?.data ?? []).map((r) => r.map(cellText));
    }
    if (name.endsWith(".xls") || name.endsWith(".ods") || name.endsWith(".numbers")) return "old_excel";
    if (/\.(csv|tsv|txt)$/.test(name) || file.type.startsWith("text/")) {
      return splitRows(decodeText(await file.arrayBuffer()));
    }
    return "unknown_file";
  } catch {
    return "unreadable";
  }
}
