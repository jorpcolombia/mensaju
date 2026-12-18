"use client";

import type {
  AccountDirectoryEntry,
  Conversation,
  ListAccountDirectoryResponse,
  ListConversationsResponse,
  StartConversationResponse,
  UpdateConversationPreferencesRequest,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { apiFetch, isApiError } from "../lib/api";
import { useCustomerSession } from "../lib/customerAuth";
import { mergeLoaded, withConversation } from "../lib/conversationList";
import { reportDelivered } from "../lib/delivered";
import { friendlyError } from "../lib/errors";
import { unreadTotal, useInboxEvents } from "../lib/inboxEvents";
import { useUnreadBadge } from "../lib/notifications";
import { Brand } from "./Brand";
import { ArchiveToggle, ConversationRow } from "./ConversationRow";
import { Directory } from "./Directory";
import { InboxTabs, type InboxTab } from "./InboxTabs";
import { ChatIcon } from "./Icons";
import { NotificationPrompt } from "./NotificationPrompt";
import { ReceivedContext, receivedHref } from "./ReceivedInbox";
import { SignIn } from "./SignIn";
import { useT } from "./I18n";

/** Whatever is not one of their conversations belongs to accounts, which need a signed-in user. */
const isTheirs = (pathname: string) => pathname === "/conversations" || pathname.startsWith(receivedHref(""));

/**
 * The inbox of someone who entered with their phone alone, at the same address as everyone's: their
 * threads and the directory on the left, the open thread on the right.
 */
export function CustomerInbox({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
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

  // Reloads when the language changes, of which the server takes note here, but not when moving between
  // threads: realtime events (conversation.read, new messages) keep the unread counts true.
  const theirs = isTheirs(pathname);
  useEffect(() => {
    if (!ready) return;
    // One kept by a Clerk user who has since signed out is not for whoever uses this device now.
    if (!session || session.clerk) {
      if (session) signOut();
      router.replace("/login");
      return;
    }
    if (!theirs) {
      router.replace("/conversations");
      return;
    }
    // A response that arrives after the session, the folder or the language changed is not shown.
    let stale = false;
    void (async () => {
      try {
        await refresh();
        const dir = await apiFetch<ListAccountDirectoryResponse>("/accounts/directory", await getToken());
        if (stale) return;
        setDirectory(dir.accounts);
        setLoaded(true);
      } catch (err) {
        if (stale) return;
        if (isApiError(err, 401)) {
          // An expired or revoked session: send the customer back to sign in.
          signOut();
          router.replace("/login");
        } else {
          setError(friendlyError(t, err, t("No pudimos cargar tus mensajes. Recarga la página.")));
        }
      }
    })();
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, session?.customerId, archived, t, theirs]);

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
      router.push(receivedHref(conversation.id));
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos abrir la conversación. Inténtalo de nuevo.")));
    }
  }

  if (!ready || !session || session.clerk) return <p className="hilo-vacio">{t("Cargando…")}</p>;

  const verifiedIds = new Set(directory.map((a) => a.id));
  const isVerified = (accountId: string) => verifiedIds.has(accountId);
  const talkingTo = new Set([...conversations, ...requests].map((c) => c.accountId));
  // With the archived ones or the requests on screen it is not known who else they talk to.
  const showingRequests = tab === "requests" && !archived;
  const others = archived || showingRequests ? [] : directory.filter((a) => !talkingTo.has(a.id));
  const shown = showingRequests ? requests : conversations;
  const firstTime = loaded && !archived && !showingRequests && shown.length === 0;

  return (
    <div className="mensajero" data-hilo={Boolean(activeId)}>
      <header className="barra">
        <Brand href="/conversations" />
        <div className="fin">
          <Link className="btn small on-dark" href="/account">
            {t("Tu cuenta")}
          </Link>
          <button
            className="btn small on-dark"
            onClick={() => {
              signOut();
              router.replace("/login");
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
                href={receivedHref(c.id)}
                title={c.accountName ?? t("Organización")}
                avatarUrl={c.accountAvatarUrl}
                verified={isVerified(c.accountId)}
                active={c.id === activeId}
                onPreference={(change) => void changePreference(c.id, change)}
              />
            ))}
          </ul>
          <Directory
            accounts={others}
            firstTime={firstTime}
            onStart={(accountId) => void startConversation(accountId)}
          />
          {/* Organizations need a user of their own, with Google or an email. */}
          <p className="muted nota-bandeja">
            {t.rich(
              "¿Tienes una organización? {0}.",
              <SignIn label={t("Entra con Google o tu correo")} className="link-btn" redirectUrl="/panel" />,
            )}
          </p>
        </aside>
        <main className="lienzo">
          <ReceivedContext.Provider
            value={{
              status: "ready",
              conversations: [...conversations, ...requests],
              getToken,
              isVerified,
              refresh: () => void refresh().catch(() => {}),
            }}
          >
            {isTheirs(pathname) && children}
          </ReceivedContext.Provider>
        </main>
      </div>
    </div>
  );
}
