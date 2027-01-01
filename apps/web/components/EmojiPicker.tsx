"use client";

import type { Language } from "@messages/shared-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { addRecent, readRecent } from "../lib/recent";
import type { Text } from "../lib/i18n";
import { useT } from "./I18n";
import { SearchIcon } from "./Icons";

const RECENT_KEY = "messages.recentEmojis";
const RECENT_MAX = 32;

/** Groups of emojibase-data, in its own numbering. 2 is skin tones and hair, not emojis to send. */
const GROUPS: [group: number, name: Text, icon: string][] = [
  [0, "Caritas", "😀"],
  [1, "Personas", "👋"],
  [3, "Animales y naturaleza", "🐶"],
  [4, "Comida", "🍕"],
  [5, "Viajes", "✈️"],
  [6, "Actividades", "⚽"],
  [7, "Objetos", "💡"],
  [8, "Símbolos", "❤️"],
  [9, "Banderas", "🏳️"],
];

/** Emoji 16 (2024) and later: many devices still show them as an empty box. */
const TOO_NEW = new Set(
  (
    "1FAE9 1FAC6 1FABE 1FADC 1FA89 1FA8F 1FADF 1F1E8-1F1F6 " +
    "1FAEA 1FAEF 1FAC8 1F9D1-200D-1FA70 1FACD 1F6D8 1FA8A 1FA8E " +
    "1FAEB 1FAF9 1FAFA 1FACC 1FADD 1F6D9 1FA8B 1FA8C 1FA8D"
  ).split(" "),
);

interface Emoji {
  unicode: string;
  label: string;
  group: number;
  /** Label and keywords, ready to compare. */
  words: string;
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

type CompactEmoji = { unicode: string; hexcode: string; label: string; group?: number; tags?: string[] };
const NAMES: Record<Language, () => Promise<{ default: CompactEmoji[] }>> = {
  es: () => import("emojibase-data/es/compact.json"),
  en: () => import("emojibase-data/en/compact.json"),
  pt: () => import("emojibase-data/pt/compact.json"),
};
const emojis = new Map<Language, Promise<Emoji[]>>();
/** Half a megabyte of names, so it loads the first time someone opens the picker. */
function loadEmojis(language: Language): Promise<Emoji[]> {
  const known = emojis.get(language);
  if (known) return known;
  const loading = NAMES[language]()
    .then(({ default: all }) =>
      all.flatMap(({ unicode, hexcode, label, group, tags = [] }) =>
        group === undefined || group === 2 || TOO_NEW.has(hexcode)
          ? []
          : [{ unicode, label, group, words: fold([label, ...tags].join(" ")) }],
      ),
    )
    .catch((err: unknown) => {
      emojis.delete(language);
      throw err;
    });
  emojis.set(language, loading);
  return loading;
}

function Grid({ items }: { items: Pick<Emoji, "unicode" | "label">[] }) {
  return (
    <div className="emojis">
      {items.map((e) => (
        <button key={e.unicode} type="button" data-emoji={e.unicode} aria-label={e.label} title={e.label}>
          {e.unicode}
        </button>
      ))}
    </div>
  );
}

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const t = useT();
  const [all, setAll] = useState<Emoji[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  // Read once, so the row does not shuffle under the finger.
  const [recent] = useState(() => readRecent<string>(RECENT_KEY));
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadEmojis(t.language).then(
      (list) => !cancelled && setAll(list),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [t.language]);

  const words = fold(search).split(/\s+/).filter(Boolean);
  const query = words.join(" ");
  const found = useMemo(
    () => (query ? (all ?? []).filter((e) => query.split(" ").every((w) => e.words.includes(w))) : null),
    [all, query],
  );
  const sections = useMemo(() => {
    if (!all) return [];
    const byUnicode = new Map(all.map((e) => [e.unicode, e]));
    return [
      { id: "recientes", name: t("Recientes"), icon: "🕘", items: recent.flatMap((u) => byUnicode.get(u) ?? []) },
      ...GROUPS.map(([group, name, icon]) => ({
        id: String(group),
        name: t(name),
        icon,
        items: all.filter((e) => e.group === group),
      })),
    ].filter((s) => s.items.length > 0);
  }, [all, recent, t]);

  return (
    <div className="selector-emojis">
      <label className="buscador">
        <span className="visually-hidden">{t("Buscar emoji")}</span>
        <SearchIcon />
        <input
          type="search"
          value={search}
          placeholder={t("Buscar emoji")}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {!found && (
        <nav className="pestanas-iconos" aria-label={t("Categorías")}>
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-label={s.name}
              title={s.name}
              onClick={() => {
                const list = scrollRef.current!;
                const section = list.querySelector<HTMLElement>(`[data-seccion="${s.id}"]`)!;
                list.scrollTop = section.offsetTop;
              }}
            >
              {s.icon}
            </button>
          ))}
        </nav>
      )}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- delegates the clicks of its emoji buttons, which take the keyboard themselves */}
      <div
        ref={scrollRef}
        className="expresiones-lista"
        onClick={(e) => {
          const emoji = (e.target as HTMLElement).closest<HTMLElement>("[data-emoji]")?.dataset.emoji;
          if (!emoji) return;
          addRecent(RECENT_KEY, emoji, RECENT_MAX);
          onPick(emoji);
        }}
      >
        {failed && (
          <p className="muted">{t("No pudimos cargar los emojis. Revisa tu internet y abre esto de nuevo.")}</p>
        )}
        {!all && !failed && <p className="muted">{t("Cargando…")}</p>}
        {found ? (
          found.length > 0 ? (
            <Grid items={found} />
          ) : (
            all && <p className="muted">{t("No hay emojis con «{0}».", search.trim())}</p>
          )
        ) : (
          sections.map((s) => (
            <section key={s.id} data-seccion={s.id} aria-label={s.name}>
              <h3>{s.name}</h3>
              <Grid items={s.items} />
            </section>
          ))
        )}
      </div>
    </div>
  );
}
