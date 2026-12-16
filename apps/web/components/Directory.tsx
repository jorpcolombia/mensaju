"use client";

import type { AccountDirectoryEntry } from "@messages/shared-types";
import { useState } from "react";
import { Avatar } from "./Avatar";
import { SearchIcon, Seal } from "./Icons";
import { useT } from "./I18n";

/** The verified accounts the person does not talk to yet, to write to one of them. */
export function Directory({
  accounts,
  firstTime,
  onStart,
}: {
  accounts: AccountDirectoryEntry[];
  /** They talk to no one yet. */
  firstTime: boolean;
  onStart: (accountId: string) => void;
}) {
  const t = useT();
  const [find, setFind] = useState("");
  if (accounts.length === 0) return null;
  const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const wanted = plain(find.trim());
  const found = wanted ? accounts.filter((a) => plain(`${a.name} ${a.description ?? ""}`).includes(wanted)) : accounts;
  return (
    <section className="directorio" aria-labelledby="directorio-titulo">
      <h2 id="directorio-titulo">{firstTime ? t("¿A quién quieres escribirle?") : t("Escríbele a alguien más")}</h2>
      <p className="muted">{t("Toca una organización para empezar a chatear.")}</p>
      {accounts.length > 6 && (
        <label className="buscar-directorio">
          <SearchIcon />
          <input
            type="search"
            className="input"
            aria-label={t("Buscar una organización")}
            placeholder={t("Buscar una organización")}
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </label>
      )}
      {found.length === 0 && <p className="muted">{t("No encontramos ninguna con ese nombre.")}</p>}
      <ul>
        {found.map((a) => (
          <li key={a.id}>
            <button className="fila" onClick={() => onStart(a.id)}>
              <Avatar name={a.name} url={a.avatarUrl} />
              <span className="fila-texto">
                <span>
                  <strong className="recorta">{a.name}</strong>
                  <Seal label={t("Verificada")} />
                </span>
                {a.description && (
                  <span className="muted">
                    <span className="recorta">{a.description}</span>
                  </span>
                )}
              </span>
              <span className="escribir" aria-hidden="true">
                {t("Escribir")}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
