"use client";

import type { Text } from "../lib/i18n";
import { useAuth } from "@clerk/nextjs";
import type {
  AccountDirectoryEntry,
  Conversation,
  ListAccountDirectoryResponse,
  ListConversationsResponse,
  MyAccount,
  StartConversationResponse,
  UpdateConversationPreferencesRequest,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { apiFetch } from "../lib/api";
import { useStableCallback } from "../lib/useLatest";
import { combineInboxes, mergeLoaded, withConversation, withOlderPage, type InboxRow } from "../lib/conversationList";
import { reportDelivered } from "../lib/delivered";
import { friendlyError } from "../lib/errors";
import { unreadTotal, useInboxEvents } from "../lib/inboxEvents";
import { customerLabel } from "../lib/labels";
import { useMe } from "../lib/me";
import { useUnreadBadge } from "../lib/notifications";
import { useOwnCustomer } from "../lib/ownCustomer";
import { cachedPage, cachePage } from "../lib/inboxCache";
import { inScope, useScope, useStoredScope } from "../lib/scope";
import { useAllLabels } from "../lib/teamTools";
import { ArchiveToggle, ConversationRow } from "./ConversationRow";
import { Directory } from "./Directory";
import { InboxTabs, type InboxTab } from "./InboxTabs";
import { SearchIcon } from "./Icons";
import { NewMessage } from "./NewMessage";
import { NotificationPrompt } from "./NotificationPrompt";
import { PHONE_HREF, ReceivedContext, receivedHref } from "./ReceivedInbox";
import { StaffBar } from "./StaffBar";
import { useT } from "./I18n";

interface StaffInboxState {
  conversations: Conversation[];
  refresh: () => Promise<void>;
  /** They confirmed their phone: what is written to them can be loaded now. */
  reloadCustomer: () => void;
}
const InboxContext = createContext<StaffInboxState>({
  conversations: [],
  refresh: async () => {},
  reloadCustomer: () => {},
});
/** The conversations the inbox shows, and how to reload them after changing one. */
export const useInbox = () => useContext(InboxContext);

const isPartialPhone = (text: string) => /^[\d\s()+.-]+$/.test(text) && text.replace(/\D/g, "").length < 7;

const NO_ACCOUNTS: MyAccount[] = [];
const LOAD_FAILED: Text = "No pudimos cargar tus mensajes. Recarga la página.";

const matches = (c: Conversation, query: string) =>
  [c.accountName, c.lastMessagePreview].some((text) => text?.toLocaleLowerCase().includes(query.toLocaleLowerCase()));

/**
 * The messenger of a signed-in person: every conversation of the accounts they can read and, beside
 * them, those where they are the customer, on the left; the open thread on the right.
 */
export function StaffInbox({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const { getToken, userId } = useAuth();
  const { id: openId } = useParams<{ id?: string }>();
  // The same conversation can be in both lists when someone writes to themself from their account.
  const pathname = usePathname();
  const receivedOpen = pathname.startsWith("/conversations/received/");
  // Broadcast lists open on the right too, without a conversation.
  const broadcasts = pathname.startsWith("/conversations/broadcasts");
  const confirmingPhone = pathname === PHONE_HREF;
  const activeId = receivedOpen || broadcasts ? undefined : openId;
  const receivedActiveId = receivedOpen ? openId : undefined;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const { me, error: meError } = useMe();
  const scope = useScope(me);
  // The list is asked for without waiting for the accounts; once they are known the scope is checked.
  const storedScope = useStoredScope();
  const listScope = me ? scope : storedScope;
  const accounts = me?.accounts ?? NO_ACCOUNTS;
  const [search, setSearch] = useState("");
  // What the list is filtered by; follows `search` once the person pauses.
  const [query, setQuery] = useState("");
  /** The filters the list on screen answers to; null until the first load. */
  const [shown, setShown] = useState<string | null>(null);
  const [archived, setArchived] = useState(false);
  /** Only the conversations with this label. */
  const [labelId, setLabelId] = useState("");
  const [archivedCount, setArchivedCount] = useState(0);
  const [composing, setComposing] = useState(false);
  const own = useOwnCustomer();
  const ownToken = own.status === "ready" ? own.getToken : null;
  const [received, setReceived] = useState<Conversation[]>([]);
  const [receivedCursor, setReceivedCursor] = useState<string | undefined>();
  const [receivedArchived, setReceivedArchived] = useState(0);
  const [requests, setRequests] = useState<Conversation[]>([]);
  const [tab, setTab] = useState<InboxTab>("chats");
  const [directory, setDirectory] = useState<AccountDirectoryEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Realtime handlers outlive a render; they need the thread open now.
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const receivedActiveRef = useRef(receivedActiveId);
  receivedActiveRef.current = receivedActiveId;

  const params = new URLSearchParams();
  if (listScope) params.set(`${listScope.type}Id`, listScope.id);
  if (query) params.set("q", query);
  else if (archived) params.set("archived", "true");
  if (labelId && !query) params.set("labelId", labelId);
  const filters = params.toString();
  // Realtime handlers outlive a render; they must reload with the filters in use now.
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  // What organizations write to the person is theirs: it shows with all the accounts or with their personal one.
  const personal =
    !scope || (scope.type === "account" && accounts.some((a) => a.id === scope.id && a.ownerType === "individual"));
  // While their customer session is on its way, the last list seen in this tab stands in for it.
  const receivedKey = `received:${archived}`;
  const showReceived =
    personal && (own.status === "ready" || (own.status === "loading" && Boolean(cachedPage(userId, receivedKey))));
  const archivedRef = useRef(archived);
  archivedRef.current = archived;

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
    cachePage(userId, `staff:${wanted}`, page);
    setShown(wanted);
    setError(null);
  }

  async function loadMoreOwn() {
    if (!nextCursor) return;
    const wanted = filters;
    const page = await apiFetch<ListConversationsResponse>(
      `/conversations?${wanted}&before=${encodeURIComponent(nextCursor)}`,
      await getToken(),
    );
    if (wanted !== filtersRef.current) return;
    setConversations((prev) => withOlderPage(prev, page.conversations));
    setNextCursor(page.nextCursor);
  }

  async function loadMore() {
    try {
      await Promise.all([loadMoreOwn(), showReceived && !query ? loadMoreReceived() : null]);
    } catch (err) {
      setError(friendlyError(t, err));
    }
  }

  async function refreshReceived() {
    if (!ownToken) return;
    const wanted = archivedRef.current;
    const token = await ownToken();
    const page = await apiFetch<ListConversationsResponse>(`/conversations${wanted ? "?archived=true" : ""}`, token);
    void reportDelivered(page.conversations, receivedActiveRef.current, token);
    if (wanted !== archivedRef.current) return;
    setReceived((shown) => mergeLoaded(shown, page.conversations));
    setReceivedCursor(page.nextCursor);
    if (page.archivedCount !== undefined) setReceivedArchived(page.archivedCount);
    cachePage(userId, `received:${wanted}`, page);
    // What accounts wrote first is listed apart; the first page says whether there is any.
    if (page.requestCount !== undefined) {
      const pending = page.requestCount
        ? (await apiFetch<ListConversationsResponse>("/conversations?requests=true", token)).conversations
        : [];
      void reportDelivered(pending, receivedActiveRef.current, token);
      setRequests((shown) => mergeLoaded(shown, pending));
      cachePage(userId, "requests", { conversations: pending });
    }
  }

  async function loadMoreReceived() {
    if (!receivedCursor || !ownToken) return;
    const wanted = archived;
    const page = await apiFetch<ListConversationsResponse>(
      `/conversations?${wanted ? "archived=true&" : ""}before=${encodeURIComponent(receivedCursor)}`,
      await ownToken(),
    );
    if (wanted !== archivedRef.current) return;
    setReceived((prev) => withOlderPage(prev, page.conversations));
    setReceivedCursor(page.nextCursor);
  }

  useEffect(() => {
    const text = search.trim();
    const timer = setTimeout(() => setQuery(text.length < 2 ? "" : text), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // The loads below read the filters in use when they run; these keep their effects from re-running
  // each render (refresh and refreshReceived are new functions every time).
  const loadNow = useStableCallback(refresh);
  const loadReceivedNow = useStableCallback(refreshReceived);
  const loadFailed = useStableCallback((err: unknown) => setError(friendlyError(t, err, t(LOAD_FAILED))));

  // Not waiting for the accounts: the API creates the local user on first sign-in either way. Moving
  // between threads loads nothing: realtime keeps the rows and their unread counts true.
  useEffect(() => {
    // What this tab last saw with these filters shows until the server answers.
    const cached = cachedPage(userId, `staff:${filters}`);
    if (cached) {
      setConversations(cached.conversations);
      setNextCursor(cached.nextCursor);
      if (cached.archivedCount !== undefined) setArchivedCount(cached.archivedCount);
    }
    loadNow().catch(loadFailed);
  }, [filters, userId, loadNow, loadFailed]);

  useEffect(() => {
    if (!showReceived) return;
    const cached = cachedPage(userId, receivedKey);
    if (cached && !ownToken) {
      setReceived(cached.conversations);
      setReceivedCursor(cached.nextCursor);
      if (cached.archivedCount !== undefined) setReceivedArchived(cached.archivedCount);
      if (!archived) setRequests(cachedPage(userId, "requests")?.conversations ?? []);
    }
    loadReceivedNow().catch(loadFailed);
  }, [showReceived, ownToken, archived, userId, receivedKey, loadReceivedNow, loadFailed]);

  useEffect(() => {
    if (!ownToken) return;
    apiFetch<ListAccountDirectoryResponse>("/accounts/directory", null)
      .then(({ accounts }) => setDirectory(accounts))
      .catch(() => {});
  }, [ownToken]);

  const verifiedIds = new Set(directory.map((a) => a.id));
  const isVerified = (accountId: string) => verifiedIds.has(accountId);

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
  useInboxEvents({
    channels: showReceived && own.status === "ready" ? `customer:${own.customerId}:notifications` : "",
    viewer: "customer",
    activeId: receivedActiveId,
    conversations: received,
    complete: !query && !archived,
    fits: (c) => !c.requestPending && !c.blocked,
    onLoaded: (c) =>
      setRequests((list) =>
        c.requestPending && !c.blocked ? withConversation(list, c, true) : list.filter((r) => r.id !== c.id),
      ),
    setConversations: setReceived,
    getToken: ownToken ?? (async () => null),
    refresh: refreshReceived,
  });
  // What others write to the person has no labels of their team.
  const byLabel = Boolean(labelId) && !query;
  const shownReceived = !showReceived || byLabel ? [] : query ? received.filter((c) => matches(c, query)) : received;
  const shownRequests = showReceived ? requests : [];
  const showingRequests = tab === "requests" && !query && !archived;
  useUnreadBadge(
    query || archived
      ? null
      : unreadTotal(conversations, activeId) + unreadTotal([...shownReceived, ...shownRequests], receivedActiveId),
  );
  // The tab empties when the last request is answered.
  useEffect(() => {
    if (tab === "requests" && shownRequests.length === 0) setTab("chats");
  }, [tab, shownRequests.length]);

  async function changePreference(row: InboxRow, change: UpdateConversationPreferencesRequest) {
    setError(null);
    const customer = row.side === "customer";
    try {
      await apiFetch(
        `/conversations/${row.conversation.id}/preferences`,
        customer ? await ownToken!() : await getToken(),
        { method: "PUT", body: JSON.stringify(change) },
      );
      await (customer ? refreshReceived() : refresh());
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
    }
  }

  async function startConversation(accountId: string) {
    if (!ownToken) return;
    setError(null);
    try {
      const { conversation } = await apiFetch<StartConversationResponse>("/conversations", await ownToken(), {
        method: "POST",
        body: JSON.stringify({ accountId }),
      });
      await refreshReceived().catch(() => {});
      router.push(receivedHref(conversation.id));
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos abrir la conversación. Inténtalo de nuevo.")));
    }
  }

  const sendable = accounts.filter((a) => a.permissions.includes("messages:send") && inScope(scope, a));
  const loading = !error && !meError && shown !== filters;
  const rows: InboxRow[] = showingRequests
    ? shownRequests.map((conversation) => ({ side: "customer" as const, conversation }))
    : query
    ? [
        ...conversations.map((conversation) => ({ side: "agent" as const, conversation })),
        ...shownReceived.map((conversation) => ({ side: "customer" as const, conversation })),
      ]
    : combineInboxes(
        { list: conversations, more: Boolean(nextCursor) },
        { list: shownReceived, more: Boolean(showReceived && !byLabel && receivedCursor) },
      );
  const hasMore = Boolean(nextCursor) || Boolean(showReceived && !byLabel && receivedCursor && !query);
  const labels = useAllLabels(() => getToken(), accounts.length > 0);
  const labelById = labels;
  const accountNames = new Map(accounts.map((a) => [a.id, a.name]));
  const scopedLabels = [...labels.values()].filter((l) =>
    accounts.some((a) => a.id === l.accountId && inScope(scope, a)),
  );
  const scopes = new Set(scopedLabels.map((l) => l.accountId));
  if (labelId && labels.size && !scopedLabels.some((l) => l.id === labelId)) setLabelId("");
  const anything = accounts.length > 0 || showReceived;
  // Once the end of the list is in sight, the accounts they could write to; never their own.
  const talkingTo = new Set([...received, ...requests].map((c) => c.accountId));
  const others =
    own.status === "ready" && showReceived && !query && !archived && !showingRequests && !hasMore && !composing
      ? directory.filter((a) => !talkingTo.has(a.id) && !accounts.some((mine) => mine.id === a.id))
      : [];
  const problem = error ?? (meError && !me ? friendlyError(t, meError, t(LOAD_FAILED)) : null);

  return (
    <div className="mensajero" data-hilo={Boolean(openId) || broadcasts || confirmingPhone}>
      <StaffBar />
      <div className="mensajero-cuerpo">
        <aside className="bandeja" aria-label={t("Conversaciones")}>
          <div className="bandeja-cabeza">
            <h1>{archived && !query ? t("Archivados") : t("Mensajes")}</h1>
            {sendable.length > 0 && (
              <div className="acciones">
                <Link
                  className="btn small"
                  href="/conversations/broadcasts"
                  aria-current={broadcasts ? "page" : undefined}
                  title={t("Listas de difusión")}
                >
                  {t("Difusión")}
                </Link>
                <button
                  className={composing ? "btn small" : "btn small primary"}
                  aria-expanded={composing}
                  onClick={() => setComposing(!composing)}
                >
                  {composing ? t("Cerrar") : t("Escribir")}
                </button>
              </div>
            )}
          </div>
          {problem && (
            <p className="alert" role="alert">
              {problem}
            </p>
          )}
          {own.status === "needsPhone" && own.waiting && (
            <p className="alert" role="status">
              {t.rich(
                "Te escribieron a tu correo. Para ver esos mensajes aquí, {0}.",
                <Link href={PHONE_HREF}>{t("confirma tu teléfono")}</Link>,
              )}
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
          {anything && (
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
          {!query && !archived && (
            <InboxTabs tab={showingRequests ? "requests" : "chats"} requestCount={shownRequests.length} onTab={setTab} />
          )}
          {showingRequests && (
            <p className="muted nota-bandeja">
              {t("Cuentas que te escribieron por primera vez. Si respondes, aceptas sus mensajes.")}
            </p>
          )}
          {!query && !showingRequests && <ArchiveToggle
              open={archived}
              count={archivedCount + (showReceived ? receivedArchived : 0)}
              onToggle={() => setArchived(!archived)} />}
          {!query && !showingRequests && scopedLabels.length > 0 && (
            <label className="filtro-etiqueta">
              <span className="visually-hidden">{t("Filtrar por etiqueta")}</span>
              <select value={labelId} onChange={(e) => setLabelId(e.target.value)}>
                <option value="">{t("Todas las etiquetas")}</option>
                {scopedLabels.map((label) => (
                  <option key={label.id} value={label.id}>
                    {scopes.size > 1 ? `${label.name} · ${accountNames.get(label.accountId) ?? ""}` : label.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {loading && rows.length === 0 && <p className="muted">{t("Cargando…")}</p>}
          {!loading && !problem && rows.length === 0 && !composing && (
            <p className="muted" role="status">
              {query ? (
                isPartialPhone(query) ? (
                  t("Para buscar por teléfono escribe al menos los últimos 7 números.")
                ) : (
                  t("No hay conversaciones con «{0}».", query)
                )
              ) : archived ? (
                t("No hay conversaciones archivadas.")
              ) : accounts.length === 0 && showReceived ? (
                t("Aún no tienes conversaciones. Cuando una organización te escriba, aparecerá aquí.")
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
            {rows.map((row) => {
              const c = row.conversation;
              const onPreference = (change: UpdateConversationPreferencesRequest) => void changePreference(row, change);
              return row.side === "customer" ? (
                <ConversationRow
                  key={`customer:${c.id}`}
                  conversation={c}
                  viewer="customer"
                  href={receivedHref(c.id)}
                  title={c.accountName ?? t("Organización")}
                  avatarUrl={c.accountAvatarUrl}
                  verified={isVerified(c.accountId)}
                  via={accounts.length > 0 ? t("Te escribe a ti") : undefined}
                  active={c.id === receivedActiveId}
                  onPreference={onPreference}
                />
              ) : (
                <ConversationRow
                  key={`agent:${c.id}`}
                  conversation={c}
                  viewer="agent"
                  href={`/conversations/${c.id}`}
                  {...customerLabel(t, c)}
                  labels={c.labelIds?.flatMap((id) => labelById.get(id) ?? [])}
                  via={scope?.type === "account" ? undefined : c.accountName}
                  active={c.id === activeId}
                  onPreference={onPreference}
                />
              );
            })}
          </ul>
          {own.status === "needsPhone" && !own.waiting && personal && !query && !archived && (
            <p className="muted">
              {t.rich(
                "Para ver aquí lo que te escriben las organizaciones, {0}.",
                <Link href={PHONE_HREF}>{t("confirma tu teléfono")}</Link>,
              )}
            </p>
          )}
          {hasMore && !showingRequests && (
            <button className="btn small" onClick={() => void loadMore()}>
              {t("Cargar más")}
            </button>
          )}
          <Directory
            accounts={others}
            firstTime={rows.length === 0}
            onStart={(accountId) => void startConversation(accountId)}
          />
        </aside>
        <main className="lienzo">
          <InboxContext.Provider value={{ conversations, refresh, reloadCustomer: own.reload }}>
            <ReceivedContext.Provider
              value={{
                status: own.status,
                conversations: [...received, ...requests],
                getToken: ownToken ?? (async () => null),
                isVerified,
                refresh: () => void refreshReceived().catch(() => {}),
              }}
            >
              {children}
            </ReceivedContext.Provider>
          </InboxContext.Provider>
        </main>
      </div>
    </div>
  );
}
