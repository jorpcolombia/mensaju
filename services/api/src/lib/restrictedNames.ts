import { RESTRICTED_BRANDS, RESTRICTED_WORDS } from "../config/restrictedNames.js";

/** Digits and signs people write for letters to get past a filter: "b4nc0l0mb1a". */
const LOOKALIKES: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

/** Brands this long are also found inside other words ("bancolombiaoficial"); shorter ones only as words. */
const BRAND_INSIDE_MIN = 7;
/** Insults are compared as words, except these long ones, which hide in nothing innocent. */
const WORD_INSIDE_MIN = 8;

/** The words of a text, simplified: no accents or capitals, letters said once ("puuuta" is "puta"). */
function words(text: string, lookalikes: boolean): string[] {
  let simple = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (lookalikes) simple = simple.replace(/[013457@$]/g, (c) => LOOKALIKES[c]!);
  return simple
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.replace(/(.)\1+/g, "$1"));
}

interface Term {
  /** As written in the list, which is what reviewers see. */
  label: string;
  words: string[];
  joined: string;
  insideMin: number;
  /** Insults also match with a plural ending. */
  plural: boolean;
}

function terms(list: readonly string[], insideMin: number, plural: boolean): Term[] {
  return list.flatMap((label) => {
    const w = words(label, false);
    return w.length ? [{ label, words: w, joined: w.join(""), insideMin, plural }] : [];
  });
}

const TERMS: Term[] = [...terms(RESTRICTED_BRANDS, BRAND_INSIDE_MIN, false), ...terms(RESTRICTED_WORDS, WORD_INSIDE_MIN, true)];

function sameWord(written: string, term: string, plural: boolean): boolean {
  return written === term || (plural && (written === `${term}s` || written === `${term}es`));
}

function found(term: Term, written: string[]): boolean {
  const { words: tw, joined, insideMin, plural } = term;
  for (let i = 0; i + tw.length <= written.length; i++) {
    if (tw.every((w, j) => sameWord(written[i + j]!, w, plural && j === tw.length - 1))) return true;
  }
  // Written together or split differently: "coca cola" in "cocacola", "mercadolibre" in "mercado-libre-co".
  if (joined.length >= insideMin) return written.join("").includes(joined);
  // Short ones only as whole words, together or apart: "at t" and "att".
  for (let i = 0; i < written.length; i++) {
    let together = "";
    for (let j = i; j < written.length && together.length < joined.length; j++) {
      together += written[j];
      if (together === joined) return true;
    }
  }
  return false;
}

/**
 * The brands and insults a name or link contains, as the list writes them; none means it can be
 * used without review. Accents, capitals, separators, repeated letters and digits that stand for
 * letters don't hide them.
 */
export function restrictedTerms(text: string): string[] {
  const variants = [words(text, false), words(text, true)];
  const matches = TERMS.filter((term) => variants.some((written) => found(term, written))).map((t) => t.label);
  return [...new Set(matches)];
}

/** Whether `terms` are all among those already approved (compared simplified, like the names). */
export function allApproved(terms: string[], approved: readonly string[] = []): boolean {
  const key = (term: string) => words(term, false).join("");
  const ok = new Set(approved.map(key));
  return terms.every((term) => ok.has(key(term)));
}
