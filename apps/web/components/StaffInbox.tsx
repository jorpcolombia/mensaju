"use client";

import { useAuth } from "@clerk/nextjs";
import type { Conversation, ListConversationsResponse, MyAccount } from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createAblyClient, type AblyRealtimeInstance } from "../lib/ably";
import { apiFetch } from "../lib/api";
import { reportDelivered } from "../lib/delivered";
import { friendlyError } from "../lib/errors";
import { useMe } from "../lib/me";
import { inScope, useScope } from "../lib/scope";
import { ConversationRow } from "./ConversationRow";
import { SearchIcon } from "./Icons";
import { NewMessage } from "./NewMessage";
import { StaffBar } from "./StaffBar";

const InboxContext = createContext<{ conversations: Conversation[]; refresh: () => Promise<void> }>({
  conversations: [],
  refresh: async () => {},
});
/** The conversations the inbox shows, and how to reload them after changing one. */
export const useInbox = () => useContext(InboxContext);

/** The API does not tell staff who the customer is; until they name them, a thread gets a short stable label. */
export function customerLabel({ customerName, customerId }: Conversation) {
  const code = customerId.slice(-4).toUpperCase();
  return customerName
    ? { title: customerName, avatarName: customerName }
    : { title: `Cliente ${code}`, avatarName: code };
}

const isPartialPhone = (text: string) => /^[\d\s()+.-]+$/.test(text) && text.replace(/\D/g, "").length < 7;

const NO_ACCOUNTS: MyAccount[] = [];
const LOAD_FAILED = "No pudimos cargar tus mensajes. Recarga la página.";

/** Staff messenger: every readable conversation on the left, the open thread on the right. */
export function StaffInbox({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const { id: activeId } = useParams<{ id?: string }>();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const { me, error: meError } = useMe();
  const scope = useScope(me);
  const accounts = me?.accounts ?? NO_ACCOUNTS;
  const [search, setSearch] = useState("");
  // What the list is filtered by; follows `search` once the person pauses.
  const [query, setQuery] = useState("");
  /** The filters the list on screen answers to; null until the first load. */
  const [shown, setShown] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ablyRef = useRef<AblyRealtimeInstance | null>(null);
  // Realtime handlers outlive a render; they need the thread open now.
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const params = new URLSearchParams();
  if (scope) params.set(`${scope.type}Id`, scope.id);
  if (query) params.set("q", query);
  const filters = params.toString();
  // Realtime handlers outlive a render; they must reload with the filters in use now.
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  async function refresh() {
    const wanted = filtersRef.current;
    const token = await getToken();
    const page = await apiFetch<ListConversationsResponse>(`/conversations?${wanted}`, token);
    void reportDelivered(page.conversations, activeIdRef.current, token);
    // The filters changed while this was loading: a newer request has the right list.
    if (wanted !== filtersRef.current) return;
    setConversations(page.conversations);
    setNextCursor(page.nextCursor);
    setShown(wanted);
    setError(null);
  }

  async function loadMore() {
    if (!nextCursor) return;
    const wanted = filters;
    try {
      const page = await apiFetch<ListConversationsResponse>(
        `/conversations?${wanted}&before=${encodeURIComponent(nextCursor)}`,
        await getToken(),
      );
      if (wanted !== filtersRef.current) return;
      setConversations((prev) => [...prev, ...page.conversations]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  useEffect(() => {
    const text = search.trim();
    const timer = setTimeout(() => setQuery(text.length < 2 ? "" : text), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Accounts first (it creates the local user on first sign-in), then the threads. Also
  // reloads when moving between threads, so the unread counts stay true.
  const ready = me !== null;
  useEffect(() => {
    if (!ready) return;
    refresh().catch((err) => setError(friendlyError(err, LOAD_FAILED)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, filters, activeId]);

  // By id, because `accounts` is a new array every time the user's data is renewed.
  const readable = accounts.filter((a) => a.permissions.includes("messages:read")).map((a) => a.id).join();
  useEffect(() => {
    if (!readable) return;
    let cancelled = false;
    void createAblyClient(getToken).then((ably) => {
      if (cancelled) {
        ably.close();
        return;
      }
      ablyRef.current = ably;
      // Connected again: the list may have changed meanwhile.
      let connected = false;
      ably.connection.on("connected", () => {
        if (connected) void refresh().catch(() => {});
        connected = true;
      });
      for (const accountId of readable.split(",")) {
        const channel = ably.channels.get(`account:${accountId}:notifications`);
        // New threads need a fresh token so the client may subscribe to their channel.
        channel.subscribe("conversation.created", () => {
          void ably.auth.authorize().catch(() => {});
          void refresh().catch(() => {});
        });
        channel.subscribe("conversation.updated", () => {
          void refresh().catch(() => {});
        });
      }
    });
    return () => {
      cancelled = true;
      ablyRef.current?.close();
      ablyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readable]);

  const sendable = accounts.filter((a) => a.permissions.includes("messages:send") && inScope(scope, a));
  const loading = !error && !meError && shown !== filters;
  const problem = error ?? (meError && !me ? friendlyError(meError, LOAD_FAILED) : null);

  return (
    <div className="mensajero" data-hilo={Boolean(activeId)}>
      <StaffBar />
      <div className="mensajero-cuerpo">
        <aside className="bandeja" aria-label="Conversaciones">
          <div className="bandeja-cabeza">
            <h1>Mensajes</h1>
            {sendable.length > 0 && (
              <button
                className={composing ? "btn small" : "btn small primary"}
                aria-expanded={composing}
                onClick={() => setComposing(!composing)}
              >
                {composing ? "Cerrar" : "Escribir"}
              </button>
            )}
          </div>
          {problem && (
            <p className="alert" role="alert">
              {problem}
            </p>
          )}
          {composing && (
            <NewMessage
              // Starts over on another account when the menu changes the scope.
              key={scope?.id}
              accounts={sendable}
              onSent={() => {
                setComposing(false);
                setSearch("");
              }}
            />
          )}
          {accounts.length > 0 && (
            <label className="buscador">
              <span className="visually-hidden">Buscar conversaciones</span>
              <SearchIcon />
              <input
                type="search"
                value={search}
                maxLength={100}
                placeholder="Nombre, teléfono o mensaje"
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          )}
          {loading && conversations.length === 0 && <p className="muted">Cargando…</p>}
          {!loading && !problem && conversations.length === 0 && !composing && (
            <p className="muted" role="status">
              {query ? (
                isPartialPhone(query) ? (
                  "Para buscar por teléfono escribe al menos los últimos 7 números."
                ) : (
                  `No hay conversaciones con «${query}».`
                )
              ) : accounts.length === 0 ? (
                <>
                  Para enviar mensajes necesitas una cuenta. <Link href="/panel">Crea la primera</Link>.
                </>
              ) : sendable.length > 0 ? (
                "Aún no hay conversaciones. Pulsa Escribir para empezar la primera."
              ) : (
                "Aún no hay conversaciones en tus cuentas."
              )}
            </p>
          )}
          <ul>
            {conversations.map((c) => (
              <ConversationRow
                key={c.id}
                conversation={c}
                href={`/conversations/${c.id}`}
                {...customerLabel(c)}
                via={scope?.type === "account" ? undefined : c.accountName}
                active={c.id === activeId}
              />
            ))}
          </ul>
          {nextCursor && (
            <button className="btn small" onClick={() => void loadMore()}>
              Cargar más
            </button>
          )}
        </aside>
        <main className="lienzo">
          <InboxContext.Provider value={{ conversations, refresh }}>{children}</InboxContext.Provider>
        </main>
      </div>
    </div>
  );
}
