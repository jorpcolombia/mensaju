"use client";

import { useClerk } from "@clerk/nextjs";
import type {
  AccountDirectoryEntry,
  Conversation,
  ListAccountDirectoryResponse,
  ListConversationsResponse,
  StartConversationResponse,
  UpdateConversationPreferencesRequest,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { apiFetch } from "../lib/api";
import { useCustomerSession } from "../lib/customerAuth";
import { mergeLoaded, withConversation } from "../lib/conversationList";
import { reportDelivered } from "../lib/delivered";
import { friendlyError } from "../lib/errors";
import { unreadTotal, useInboxEvents } from "../lib/inboxEvents";
import { useUnreadBadge } from "../lib/notifications";
import { Avatar } from "./Avatar";
import { Brand } from "./Brand";
import { ArchiveToggle, ConversationRow } from "./ConversationRow";
import { InboxTabs, type InboxTab } from "./InboxTabs";
import { ChatIcon, SearchIcon, Seal } from "./Icons";
import { NotificationPrompt } from "./NotificationPrompt";
import { useT } from "./I18n";

interface CustomerInboxState {
  /** Chats and requests: whichever the open thread is. */
  conversations: Conversation[];
  /** Something was accepted, blocked or reported: the lists change. */
  refresh: () => Promise<void>;
  /** The public directory only lists verified accounts, so being in it earns the seal. */
  isVerified: (accountId: string) => boolean;
}
const InboxContext = createContext<CustomerInboxState>({
  conversations: [],
  refresh: async () => {},
  isVerified: () => false,
});
export const useCustomerInbox = () => useContext(InboxContext);

/** Customer messenger: their threads and the directory on the left, the open thread on the right. */
export function CustomerInbox({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const clerk = useClerk();
  const { id: activeId } = useParams<{ id?: string }>();
  const { session, ready, getToken, signOut } = useCustomerSession();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [directory, setDirectory] = useState<AccountDirectoryEntry[]>([]);
  const [archived, setArchived] = useState(false);
  const [archivedCount, setArchivedCount] = useState(0);
  const [tab, setTab] = useState<InboxTab>("chats");
  const [requests, setRequests] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [find, setFind] = useState("");
  // Realtime handlers outlive a render; they need the thread open now.
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const archivedRef = useRef(archived);
  archivedRef.current = archived;

  async function refresh() {
    const token = await getToken();
    const wanted = archivedRef.current;
    const page = await apiFetch<ListConversationsResponse>(`/conversations${wanted ? "?archived=true" : ""}`, token);
    void reportDelivered(page.conversations, activeIdRef.current, token);
    if (wanted !== archivedRef.current) return;
    setConversations((shown) => mergeLoaded(shown, page.conversations));
    if (page.archivedCount !== undefined) setArchivedCount(page.archivedCount);
    // Requests are listed apart; the first page says whether there are any.
    if (page.requestCount !== undefined) {
      const pending = page.requestCount
        ? (await apiFetch<ListConversationsResponse>("/conversations?requests=true", token)).conversations
        : [];
      void reportDelivered(pending, activeIdRef.current, token);
      setRequests((shown) => mergeLoaded(shown, pending));
    }
  }

  // Also reloads when moving between threads, so the unread counts stay true, and when the language
  // changes, of which the server takes note here.
  useEffect(() => {
    if (!ready) return;
    if (!session) {
      router.replace("/c");
      return;
    }
    void (async () => {
      try {
        await refresh();
        const dir = await apiFetch<ListAccountDirectoryResponse>("/accounts/directory", await getToken());
        setDirectory(dir.accounts);
        setLoaded(true);
      } catch (err) {
        if (String(err).includes(" 401 ")) {
          // An expired or revoked session: send the customer back to sign in.
          signOut();
          router.replace("/c");
        } else {
          setError(friendlyError(t, err, t("No pudimos cargar tus mensajes. Recarga la página.")));
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, session?.customerId, activeId, archived, t]);

  useInboxEvents({
    channels: session ? `customer:${session.customerId}:notifications` : "",
    viewer: "customer",
    activeId,
    conversations,
    complete: !archived,
    fits: (c) => !c.requestPending && !c.blocked,
    onLoaded: (c) =>
      setRequests((list) =>
        c.requestPending && !c.blocked ? withConversation(list, c, true) : list.filter((r) => r.id !== c.id),
      ),
    setConversations,
    getToken,
    refresh,
  });
  useUnreadBadge(archived ? null : unreadTotal([...conversations, ...requests], activeId));
  // The tab empties when the last request is answered.
  useEffect(() => {
    if (tab === "requests" && loaded && requests.length === 0) setTab("chats");
  }, [tab, loaded, requests.length]);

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

  async function startConversation(accountId: string) {
    setError(null);
    try {
      const { conversation } = await apiFetch<StartConversationResponse>("/conversations", await getToken(), {
        method: "POST",
        body: JSON.stringify({ accountId }),
      });
      router.push(`/c/conversations/${conversation.id}`);
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos abrir la conversación. Inténtalo de nuevo.")));
    }
  }

  if (!ready || !session) return <p className="hilo-vacio">{t("Cargando…")}</p>;

  const verifiedIds = new Set(directory.map((a) => a.id));
  const isVerified = (accountId: string) => verifiedIds.has(accountId);
  const talkingTo = new Set([...conversations, ...requests].map((c) => c.accountId));
  // With the archived ones or the requests on screen it is not known who else they talk to.
  const showingRequests = tab === "requests" && !archived;
  const others = archived || showingRequests ? [] : directory.filter((a) => !talkingTo.has(a.id));
  const shown = showingRequests ? requests : conversations;
  const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const wanted = plain(find.trim());
  const found = wanted ? others.filter((a) => plain(`${a.name} ${a.description ?? ""}`).includes(wanted)) : others;
  const firstTime = loaded && !archived && !showingRequests && shown.length === 0;

  return (
    <div className="mensajero" data-hilo={Boolean(activeId)}>
      <header className="barra">
        <Brand href="/c/conversations" />
        <div className="fin">
          <Link className="btn small on-dark" href="/c/cuenta">
            {t("Tu cuenta")}
          </Link>
          <button
            className="btn small on-dark"
            onClick={() => {
              const { clerk: withClerk } = session;
              signOut();
              // Otherwise the next person on this device could enter with one click.
              if (withClerk) void clerk.signOut({ redirectUrl: "/c" });
              else router.replace("/c");
            }}
          >
            {t("Salir")}
          </button>
        </div>
      </header>
      <div className="mensajero-cuerpo">
        <aside className="bandeja" aria-label={t("Conversaciones")}>
          <div className="bandeja-cabeza">
            <h1>{archived ? t("Archivados") : showingRequests ? t("Solicitudes") : t("Mis mensajes")}</h1>
          </div>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          <NotificationPrompt owner="customer" getToken={getToken} />
          {!archived && <InboxTabs tab={tab} requestCount={requests.length} onTab={setTab} />}
          {showingRequests && (
            <p className="muted nota-bandeja">
              {t("Cuentas que te escribieron por primera vez. Si respondes, aceptas sus mensajes.")}
            </p>
          )}
          {!showingRequests && (
            <ArchiveToggle open={archived} count={archivedCount} onToggle={() => setArchived(!archived)} />
          )}
          {!loaded && !error && <p className="muted">{t("Cargando…")}</p>}
          {loaded && archived && shown.length === 0 && (
            <p className="muted">{t("No hay conversaciones archivadas.")}</p>
          )}
          {firstTime && (
            <div className="bienvenida">
              <ChatIcon />
              <h2>{t("Aquí llegan tus mensajes")}</h2>
              <p className="muted">
                {others.length > 0
                  ? t("Cuando una organización te escriba, lo verás aquí. También puedes escribirle tú: elige una abajo.")
                  : t("Cuando una organización te escriba, lo verás aquí y te avisaremos.")}
              </p>
            </div>
          )}
          <ul>
            {shown.map((c) => (
              <ConversationRow
                key={c.id}
                conversation={c}
                viewer="customer"
                href={`/c/conversations/${c.id}`}
                title={c.accountName ?? t("Organización")}
                avatarUrl={c.accountAvatarUrl}
                verified={isVerified(c.accountId)}
                active={c.id === activeId}
                onPreference={(change) => void changePreference(c.id, change)}
              />
            ))}
          </ul>
          {others.length > 0 && (
            <section className="directorio" aria-labelledby="directorio-titulo">
              <h2 id="directorio-titulo">
                {firstTime ? t("¿A quién quieres escribirle?") : t("Escríbele a alguien más")}
              </h2>
              <p className="muted">{t("Toca una organización para empezar a chatear.")}</p>
              {others.length > 6 && (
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
                    <button className="fila" onClick={() => void startConversation(a.id)}>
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
          )}
        </aside>
        <main className="lienzo">
          <InboxContext.Provider value={{ conversations: [...conversations, ...requests], refresh, isVerified }}>
            {children}
          </InboxContext.Provider>
        </main>
      </div>
    </div>
  );
}
