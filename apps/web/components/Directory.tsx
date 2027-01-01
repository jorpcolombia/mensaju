"use client";

import { useAuth } from "@clerk/nextjs";
import {
  accountLinkPath,
  linkQuery,
  type AccountDirectoryEntry,
  type ListAccountDirectoryResponse,
} from "@messages/shared-types";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { useCustomerSession } from "../lib/customerAuth";
import { friendlyError } from "../lib/errors";
import { Avatar } from "./Avatar";
import { SearchIcon, Seal } from "./Icons";
import { useT } from "./I18n";

const PAGE_SIZE = 50;
const TYPING_MS = 250;
/** Tells the account, among the visits to its link, the ones that came from here. */
const FROM_DIRECTORY = linkQuery({ utm: { source: "mensaju", medium: "directory" } });

/** The search and the list of `/directory`: each account opens its public link, where anyone can write to it. */
export function Directory({ initialQuery }: { initialQuery: string }) {
  const t = useT();
  const { isSignedIn } = useAuth();
  const { session } = useCustomerSession();
  const [typed, setTyped] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [accounts, setAccounts] = useState<AccountDirectoryEntry[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [error, setError] = useState<unknown>(null);
  // Only the answer to the last request is shown.
  const lastRequest = useRef(0);

  const load = useCallback(async (q: string, cursor?: string) => {
    const request = ++lastRequest.current;
    const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (q) params.set("q", q);
    if (cursor) params.set("cursor", cursor);
    try {
      const page = await apiFetch<ListAccountDirectoryResponse>(`/accounts/directory?${params}`, null);
      if (request !== lastRequest.current) return;
      setAccounts((shown) => (cursor && shown ? [...shown, ...page.accounts] : page.accounts));
      setNextCursor(page.nextCursor);
      setError(null);
    } catch (err) {
      if (request === lastRequest.current) setError(err);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed.trim()), TYPING_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  useEffect(() => {
    // The search stays in the address, to come back to it or share it.
    window.history.replaceState(null, "", query ? `/directory?${new URLSearchParams({ q: query })}` : "/directory");
    void load(query);
  }, [query, load]);

  return (
    <div className="directorio">
      <label className="buscar-directorio">
        <SearchIcon />
        <input
          type="search"
          className="input"
          aria-label={t("Buscar una organización")}
          placeholder={t("Buscar una organización")}
          value={typed}
          maxLength={100}
          onChange={(e) => setTyped(e.target.value)}
        />
      </label>
      {error !== null && (
        <p className="alert" role="alert">
          {friendlyError(t, error, t("No pudimos cargar el directorio. Recarga la página."))}
        </p>
      )}
      <div role="status">
        {!accounts && error === null && <p className="muted">{t("Cargando…")}</p>}
        {accounts?.length === 0 && (
          <p className="muted">
            {query ? t("No encontramos ninguna con «{0}».", query) : t("Todavía no hay nadie en el directorio.")}
          </p>
        )}
      </div>
      {accounts && accounts.length > 0 && (
        <ul>
          {accounts.map((a) => (
            <li key={a.id}>
              <Link className="fila" href={`${accountLinkPath(a)}${FROM_DIRECTORY}`} prefetch={false}>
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
              </Link>
            </li>
          ))}
        </ul>
      )}
      {nextCursor && (
        <button className="btn small" onClick={() => void load(query, nextCursor)}>
          {t("Cargar más")}
        </button>
      )}
      {(isSignedIn || session) && (
        <p>
          <Link href="/conversations">{t("Volver a mis mensajes")}</Link>
        </p>
      )}
    </div>
  );
}
