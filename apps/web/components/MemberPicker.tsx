"use client";

import { useAuth } from "@clerk/nextjs";
import { MAX_BROADCAST_MEMBERS } from "@messages/shared-types";
import type { Conversation, ListConversationsResponse } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { customerLabel } from "../lib/labels";
import { Avatar } from "./Avatar";
import { SearchIcon } from "./Icons";
import { useT } from "./I18n";

/**
 * Chooses the members of a broadcast list among the customers the account already talks to:
 * each member is one of its conversations. The chosen ones come first, in the order they were added.
 */
export function MemberPicker({
  accountId,
  selected,
  onChange,
}: {
  accountId: string;
  selected: Conversation[];
  onChange: (members: Conversation[]) => void;
}) {
  const t = useT();
  const { getToken } = useAuth();
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const full = selected.length >= MAX_BROADCAST_MEMBERS;

  useEffect(() => {
    let current = true;
    const text = search.trim();
    const timer = setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams({ accountId, limit: "50" });
      if (text.length >= 2) params.set("q", text);
      try {
        const page = await apiFetch<ListConversationsResponse>(
          `/conversations?${params}`,
          await getToken(),
        );
        if (current) setFound(page.conversations);
      } catch {
        if (current) setFound([]);
      }
      if (current) setLoading(false);
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, search]);

  const chosen = new Set(selected.map((c) => c.id));
  const toggle = (c: Conversation) =>
    onChange(chosen.has(c.id) ? selected.filter((s) => s.id !== c.id) : [...selected, c]);
  const others = found.filter((c) => !chosen.has(c.id));

  const row = (c: Conversation) => {
    const label = customerLabel(t, c);
    const checked = chosen.has(c.id);
    return (
      <li key={c.id}>
        <label className="miembro">
          <input
            type="checkbox"
            checked={checked}
            disabled={!checked && full}
            onChange={() => toggle(c)}
          />
          <Avatar name={label.avatarName} />
          <span>{label.title}</span>
        </label>
      </li>
    );
  };

  return (
    <div className="miembros">
      <p className="muted" role="status">
        {t("{0} de {1} personas", String(selected.length), String(MAX_BROADCAST_MEMBERS))}
      </p>
      {selected.length > 0 && <ul>{selected.map(row)}</ul>}
      <label className="buscador">
        <span className="visually-hidden">{t("Buscar clientes")}</span>
        <SearchIcon />
        <input
          type="search"
          value={search}
          maxLength={100}
          placeholder={t("Nombre, teléfono o mensaje")}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {full && (
        <p className="muted">
          {t("La lista está completa. Quita a alguien para agregar a otra persona.")}
        </p>
      )}
      {loading ? (
        <p className="muted">{t("Cargando…")}</p>
      ) : others.length ? (
        <ul>{others.map(row)}</ul>
      ) : (
        <p className="muted">
          {search.trim()
            ? t("No hay conversaciones con «{0}».", search.trim())
            : t("Solo puedes agregar a quienes ya tienen una conversación con esta cuenta.")}
        </p>
      )}
    </div>
  );
}
