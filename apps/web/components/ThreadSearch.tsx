"use client";

import type { MessageMatch, SearchMessagesResponse } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { ChevronIcon, CloseIcon, SearchIcon } from "./Icons";
import { useT } from "./I18n";

/** Finds a text in one conversation and goes through the messages that have it, newest first. */
export function ThreadSearch({
  conversationId,
  getToken,
  onGo,
  onClose,
}: {
  conversationId: string;
  getToken: () => Promise<string | null>;
  onGo: (messageId: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [text, setText] = useState("");
  const [matches, setMatches] = useState<MessageMatch[] | null>(null);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const go = useRef(onGo);
  go.current = onGo;

  useEffect(() => {
    const q = text.trim();
    let stale = false;
    setMatches(null);
    setFailed(false);
    if (q.length < 2) return;
    const timer = setTimeout(async () => {
      try {
        const { matches } = await apiFetch<SearchMessagesResponse>(
          `/conversations/${conversationId}/messages/search?q=${encodeURIComponent(q)}`,
          await getToken(),
        );
        if (stale) return;
        setMatches(matches);
        setIndex(0);
        if (matches[0]) go.current(matches[0].id);
      } catch {
        if (!stale) setFailed(true);
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [text, conversationId, getToken]);

  function move(step: number) {
    const next = matches?.[index + step];
    if (!next) return;
    setIndex(index + step);
    onGo(next.id);
  }
  const found = matches && (matches.length ? t("{0} de {1}", index + 1, matches.length) : t("Sin resultados"));

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape and Enter from any of its fields
    <div
      className="buscar-hilo"
      role="search"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") move(e.shiftKey ? -1 : 1);
      }}
    >
      <label className="buscador">
        <span className="visually-hidden">{t("Buscar en esta conversación")}</span>
        <SearchIcon />
        <input
          type="search"
          autoFocus
          value={text}
          maxLength={100}
          placeholder={t("Buscar aquí")}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <span className="muted" role="status">
        {failed ? t("No se pudo buscar") : found}
      </span>
      <button
        type="button"
        className="redondo arriba"
        aria-label={t("Resultado más antiguo")}
        disabled={!matches?.[index + 1]}
        onClick={() => move(1)}
      >
        <ChevronIcon />
      </button>
      <button
        type="button"
        className="redondo"
        aria-label={t("Resultado más reciente")}
        disabled={!matches || index === 0}
        onClick={() => move(-1)}
      >
        <ChevronIcon />
      </button>
      <button type="button" className="redondo" aria-label={t("Cerrar la búsqueda")} onClick={onClose}>
        <CloseIcon />
      </button>
    </div>
  );
}
