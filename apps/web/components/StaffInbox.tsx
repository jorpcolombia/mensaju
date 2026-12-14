"use client";

import type { Text } from "../lib/i18n";
import { useAuth } from "@clerk/nextjs";
import type {
  Conversation,
  ListConversationsResponse,
  MyAccount,
  UpdateConversationPreferencesRequest,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { apiFetch } from "../lib/api";
import { mergeLoaded } from "../lib/conversationList";
import { reportDelivered } from "../lib/delivered";
import { friendlyError } from "../lib/errors";
import { useInboxEvents } from "../lib/inboxEvents";
import { customerLabel } from "../lib/labels";
import { useMe } from "../lib/me";
import { inScope, useScope } from "../lib/scope";
import { ArchiveToggle, ConversationRow } from "./ConversationRow";
import { SearchIcon } from "./Icons";
import { NewMessage } from "./NewMessage";
import { NotificationPrompt } from "./NotificationPrompt";
import { StaffBar } from "./StaffBar";
import { useT } from "./I18n";

const InboxContext = createContext<{ conversations: Conversation[]; refresh: () => Promise<void> }>({
  conversations: [],
  refresh: async () => {},
});
/** The conversations the inbox shows, and how to reload them after changing one. */
export const useInbox = () => useContext(InboxContext);

const isPartialPhone = (text: string) => /^[\d\s()+.-]+$/.test(text) && text.replace(/\D/g, "").length < 7;

const NO_ACCOUNTS: MyAccount[] = [];
const LOAD_FAILED: Text = "No pudimos cargar tus mensajes. Recarga la página.";

/** Staff messenger: every readable conversation on the left, the open thread on the right. */
export function StaffInbox({ children }: { children: ReactNode }) {
  const t = useT();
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
  const [archived, setArchived] = useState(false);
  const [archivedCount, setArchivedCount] = useState(0);
  const [composing, setComposing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Realtime handlers outlive a render; they need the thread open now.
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const params = new URLSearchParams();
  if (scope) params.set(`${scope.type}Id`, scope.id);
  if (query) params.set("q", query);
  else if (archived) params.set("archived", "true");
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
    setConversations((shown) => mergeLoaded(shown, page.conversations));
    setNextCursor(page.nextCursor);
    if (page.archivedCount !== undefined) setArchivedCount(page.archivedCount);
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
      setError(friendlyError(t, err));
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
    refresh().catch((err) => setError(friendlyError(t, err, t(LOAD_FAILED))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, filters, activeId]);

  // By id, because `accounts` is a new array every time the user's data is renewed.
  const readable = accounts
    .filter((a) => a.permissions.includes("messages:read"))
    .map((a) => `account:${a.id}:notifications`)
    .join();
  useInboxEvents({
    channels: readable,
    viewer: "agent",
    activeId,
    conversations,
    complete: !query && !archived,
    shows: (accountId) => accounts.some((a) => a.id === accountId && inScope(scope, a)),
    setConversations,
    getToken,
    refresh,
  });

  async function changePreference(conversationId: string, change: UpdateConversationPreferencesRequest) {
    setError(null);
    try {
      await apiFetch(`/conversations/${conversationId}/preferences`, await getToken(), {
        method: "PUT",
        body: JSON.stringify(change),
      });
      await refresh();
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
    }
  }

  const sendable = accounts.filter((a) => a.permissions.includes("messages:send") && inScope(scope, a));
  const loading = !error && !meError && shown !== filters;
  const problem = error ?? (meError && !me ? friendlyError(t, meError, t(LOAD_FAILED)) : null);

  return (
    <div className="mensajero" data-hilo={Boolean(activeId)}>
      <StaffBar />
      <div className="mensajero-cuerpo">
        <aside className="bandeja" aria-label={t("Conversaciones")}>
          <div className="bandeja-cabeza">
            <h1>{archived && !query ? t("Archivados") : t("Mensajes")}</h1>
            {sendable.length > 0 && (
              <button
                className={composing ? "btn small" : "btn small primary"}
                aria-expanded={composing}
                onClick={() => setComposing(!composing)}
              >
                {composing ? t("Cerrar") : t("Escribir")}
              </button>
            )}
          </div>
          {problem && (
            <p className="alert" role="alert">
              {problem}
            </p>
          )}
          {accounts.length > 0 && <NotificationPrompt owner="staff" getToken={getToken} />}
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
              <span className="visually-hidden">{t("Buscar conversaciones")}</span>
              <SearchIcon />
              <input
                type="search"
                value={search}
                maxLength={100}
                placeholder={t("Nombre, teléfono o mensaje")}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          )}
          {!query && <ArchiveToggle open={archived} count={archivedCount} onToggle={() => setArchived(!archived)} />}
          {loading && conversations.length === 0 && <p className="muted">{t("Cargando…")}</p>}
          {!loading && !problem && conversations.length === 0 && !composing && (
            <p className="muted" role="status">
              {query ? (
                isPartialPhone(query) ? (
                  t("Para buscar por teléfono escribe al menos los últimos 7 números.")
                ) : (
                  t("No hay conversaciones con «{0}».", query)
                )
              ) : archived ? (
                t("No hay conversaciones archivadas.")
              ) : accounts.length === 0 ? (
                <>
                  {t.rich(
                    "Para enviar mensajes necesitas una cuenta. {0}.",
                    <Link href="/panel">{t("Crea la primera")}</Link>,
                  )}
                </>
              ) : sendable.length > 0 ? (
                t("Aún no hay conversaciones. Pulsa Escribir para empezar la primera.")
              ) : (
                t("Aún no hay conversaciones en tus cuentas.")
              )}
            </p>
          )}
          <ul>
            {conversations.map((c) => (
              <ConversationRow
                key={c.id}
                conversation={c}
                viewer="agent"
                href={`/conversations/${c.id}`}
                {...customerLabel(t, c)}
                via={scope?.type === "account" ? undefined : c.accountName}
                active={c.id === activeId}
                onPreference={(change) => void changePreference(c.id, change)}
              />
            ))}
          </ul>
          {nextCursor && (
            <button className="btn small" onClick={() => void loadMore()}>
              {t("Cargar más")}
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
