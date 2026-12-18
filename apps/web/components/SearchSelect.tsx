"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Option } from "../lib/places";
import { Flag } from "./Flag";
import { useT } from "./I18n";

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Every word has to appear; the ones that start with what was typed go first. */
function search(options: Option[], query: string): Option[] {
  const wanted = plain(query).trim();
  if (!wanted) return options;
  const words = wanted.split(/\s+/);
  const found = options.filter(({ value, label, detail }) => {
    const text = plain(`${label} ${detail ?? ""} ${value}`);
    return words.every((word) => text.includes(word));
  });
  const starts = (option: Option) => plain(option.label).startsWith(wanted);
  return [...found.filter(starts), ...found.filter((option) => !starts(option))];
}

/** A field to choose one of many options, typing to find it. Left empty, it chooses none. */
export function SearchSelect({
  label,
  hint,
  placeholder,
  options,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  placeholder: string;
  options: Option[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const t = useT();
  const id = useId();
  const listRef = useRef<HTMLUListElement>(null);
  /** What is being typed; null while the list is closed. */
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const open = query !== null;
  const selected = options.find((option) => option.value === value);
  const selectedText = selected?.label ?? "";
  // It stands for the choice, so not while another one is being typed.
  const flag = query === null || query === selectedText ? selected?.flag : undefined;
  // Opening it shows everything: what is written then is the choice, not a search.
  const shown = open ? search(options, query === selectedText ? "" : query) : [];

  function show() {
    if (open) return;
    setQuery(selectedText);
    setActive(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
  }
  function choose(option: Option) {
    onChange(option.value);
    setQuery(null);
  }

  // Near the bottom of the window the list would open out of sight.
  useEffect(() => {
    if (open) listRef.current?.parentElement?.scrollIntoView({ block: "nearest" });
  }, [open]);
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      const step = e.key === "ArrowDown" ? 1 : -1;
      if (shown.length) setActive((active + step + shown.length) % shown.length);
    } else if (e.key === "Enter" && open) {
      // Chooses instead of sending the form.
      e.preventDefault();
      if (query === "") {
        onChange(null);
        setQuery(null);
      } else if (shown[active]) choose(shown[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setQuery(null);
    }
  }

  return (
    <div className="field buscable">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div data-bandera={Boolean(flag)}>
        {flag && <Flag country={flag} />}
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${id}-${shown[active].value}` : undefined}
          aria-describedby={hint ? `${id}-ayuda` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={query ?? selectedText}
          onFocus={(e) => e.target.select()}
          onClick={show}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            if (query === "") onChange(null);
            setQuery(null);
          }}
        />
        {open && (
          <div className="buscable-lista">
            <ul ref={listRef} id={`${id}-lista`} role="listbox" aria-label={label}>
              {shown.map((option, i) => (
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- the keyboard stays in the search field, which moves through the options (aria-activedescendant)
                <li
                  key={option.value}
                  id={`${id}-${option.value}`}
                  role="option"
                  aria-selected={option.value === value}
                  data-activa={i === active}
                  // The focus stays in the text.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(option)}
                >
                  {option.flag && <Flag country={option.flag} />}
                  <span>
                    {option.label}
                    {option.detail && <small>{option.detail}</small>}
                  </span>
                </li>
              ))}
            </ul>
            {shown.length === 0 && <p className="muted">{t("Nada coincide con «{0}».", query)}</p>}
          </div>
        )}
      </div>
      <span className="visually-hidden" aria-live="polite">
        {open && query !== selectedText ? t("{0} resultados", shown.length) : ""}
      </span>
      {hint && <small id={`${id}-ayuda`}>{hint}</small>}
    </div>
  );
}
