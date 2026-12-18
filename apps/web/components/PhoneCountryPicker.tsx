"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { PhoneCountry } from "../lib/phoneCountries";
import { Flag } from "./Flag";
import { useT } from "./I18n";

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * By name or ISO code ("colombia", "co"), or by calling code ("57", "+57"). Exact codes go first, then
 * names that start with what was typed.
 */
function search(countries: PhoneCountry[], query: string): PhoneCountry[] {
  const wanted = plain(query).trim();
  if (!wanted) return countries;
  const digits = wanted.replace(/^\+/, "");
  if (/^\d+$/.test(digits)) {
    const found = countries.filter((c) => c.callingCode.startsWith(digits));
    return [...found.filter((c) => c.callingCode === digits), ...found.filter((c) => c.callingCode !== digits)];
  }
  const found = countries.filter((c) => plain(c.name).includes(wanted) || c.code.toLowerCase() === wanted);
  const rank = (c: PhoneCountry) => (c.code.toLowerCase() === wanted ? 0 : plain(c.name).startsWith(wanted) ? 1 : 2);
  return found.sort((a, b) => rank(a) - rank(b));
}

/** The flag and calling code before the phone number; it opens a list to find the country by typing. */
export function PhoneCountryPicker({
  countries,
  value,
  onChange,
}: {
  countries: PhoneCountry[];
  value: string;
  onChange: (code: string) => void;
}) {
  const t = useT();
  const id = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const chosen = countries.find((c) => c.code === value);
  const shown = open ? search(countries, query) : [];

  function show() {
    setQuery("");
    setActive(Math.max(0, countries.findIndex((c) => c.code === value)));
    setOpen(true);
  }
  function close(focusButton = false) {
    setOpen(false);
    if (focusButton) boxRef.current?.querySelector("button")?.focus();
  }
  function choose(country: PhoneCountry) {
    onChange(country.code);
    close(true);
  }

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);
  // A tap anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      if (shown.length) setActive((active + step + shown.length) % shown.length);
    } else if (e.key === "Enter") {
      // Chooses instead of sending the form.
      e.preventDefault();
      if (shown[active]) choose(shown[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className="telefono-pais" ref={boxRef}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={chosen ? `${t("País")}: ${chosen.name} (+${chosen.callingCode})` : t("País")}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            show();
          }
        }}
      >
        {chosen && <Flag country={chosen.code} />}+{chosen?.callingCode}
      </button>
      {open && (
        <div className="buscable-lista telefono-pais-lista">
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-lista`}
            aria-autocomplete="list"
            aria-activedescendant={shown[active] ? `${id}-${shown[active].code}` : undefined}
            aria-label={t("Busca país o código")}
            autoComplete="off"
            spellCheck={false}
            placeholder={t("Busca país o código")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
          <ul ref={listRef} id={`${id}-lista`} role="listbox" aria-label={t("País")}>
            {shown.map((c, i) => (
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- the keyboard stays in the search field, which moves through the options (aria-activedescendant)
              <li
                key={c.code}
                id={`${id}-${c.code}`}
                role="option"
                aria-selected={c.code === value}
                data-activa={i === active}
                // The focus stays in the search.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c)}
              >
                <Flag country={c.code} />
                <span>
                  {c.name} <small>+{c.callingCode}</small>
                </span>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="muted">{t("Nada coincide con «{0}».", query)}</p>}
          <span className="visually-hidden" aria-live="polite">
            {query ? t("{0} resultados", shown.length) : ""}
          </span>
        </div>
      )}
    </div>
  );
}
