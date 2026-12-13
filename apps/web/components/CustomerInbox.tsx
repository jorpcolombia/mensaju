"use client";

import type {
  AccountDirectoryEntry,
  Conversation,
  ListAccountDirectoryResponse,
  ListConversationsResponse,
  StartConversationResponse,
} from "@messages/shared-types";
import { useParams, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createAblyClient, type AblyRealtimeInstance } from "../lib/ably";
import { apiFetch } from "../lib/api";
import { useCustomerSession } from "../lib/customerAuth";
import { reportDelivered } from "../lib/delivered";
import { friendlyError } from "../lib/errors";
import { Avatar } from "./Avatar";
import { Brand } from "./Brand";
import { ConversationRow } from "./ConversationRow";
import { Seal } from "./Icons";

interface CustomerInboxState {
  conversations: Conversation[];
  /** The public directory only lists verified accounts, so being in it earns the seal. */
  isVerified: (accountId: string) => boolean;
}
const InboxContext = createContext<CustomerInboxState>({ conversations: [], isVerified: () => false });
export const useCustomerInbox = () => useContext(InboxContext);

/** Customer messenger: their threads and the directory on the left, the open thread on the right. */
export function CustomerInbox({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { id: activeId } = useParams<{ id?: string }>();
  const { session, ready, getToken, signOut } = useCustomerSession();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [directory, setDirectory] = useState<AccountDirectoryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ablyRef = useRef<AblyRealtimeInstance | null>(null);
  // Realtime handlers outlive a render; they need the thread open now.
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  async function refresh() {
    const token = await getToken();
    const page = await apiFetch<ListConversationsResponse>("/conversations", token);
    setConversations(page.conversations);
    void reportDelivered(page.conversations, activeIdRef.current, token);
  }

  // Also reloads when moving between threads, so the unread counts stay true.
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
          setError(friendlyError(err, "No pudimos cargar tus mensajes. Recarga la página."));
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, session?.customerId, activeId]);

  useEffect(() => {
    if (!session) return;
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
      const channel = ably.channels.get(`customer:${session.customerId}:notifications`);
      // A brand-new thread (e.g. an organization messaging first) needs a fresh token
      // so this client may subscribe to its channel.
      channel.subscribe("conversation.created", () => {
        void ably.auth.authorize().catch(() => {});
        void refresh().catch(() => {});
      });
      channel.subscribe("conversation.updated", () => {
        void refresh().catch(() => {});
      });
    });
    return () => {
      cancelled = true;
      ablyRef.current?.close();
      ablyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.customerId]);

  async function startConversation(accountId: string) {
    setError(null);
    try {
      const { conversation } = await apiFetch<StartConversationResponse>("/conversations", await getToken(), {
        method: "POST",
        body: JSON.stringify({ accountId }),
      });
      router.push(`/c/conversations/${conversation.id}`);
    } catch (err) {
      setError(friendlyError(err, "No pudimos abrir la conversación. Inténtalo de nuevo."));
    }
  }

  if (!ready || !session) return <p className="hilo-vacio">Cargando…</p>;

  const verifiedIds = new Set(directory.map((a) => a.id));
  const isVerified = (accountId: string) => verifiedIds.has(accountId);
  const talkingTo = new Set(conversations.map((c) => c.accountId));
  const others = directory.filter((a) => !talkingTo.has(a.id));

  return (
    <div className="mensajero" data-hilo={Boolean(activeId)}>
      <header className="barra">
        <Brand href="/c/conversations" />
        <div className="fin">
          <button
            className="btn small on-dark"
            onClick={() => {
              signOut();
              router.replace("/c");
            }}
          >
            Salir
          </button>
        </div>
      </header>
      <div className="mensajero-cuerpo">
        <aside className="bandeja" aria-label="Conversaciones">
          <div className="bandeja-cabeza">
            <h1>Mis mensajes</h1>
          </div>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {!loaded && !error && <p className="muted">Cargando…</p>}
          {loaded && conversations.length === 0 && (
            <p className="muted">
              {others.length > 0
                ? "Aún no tienes conversaciones. Elige abajo a quién escribirle."
                : "Aún no tienes conversaciones. Cuando una organización te escriba, aparecerá aquí."}
            </p>
          )}
          <ul>
            {conversations.map((c) => (
              <ConversationRow
                key={c.id}
                conversation={c}
                href={`/c/conversations/${c.id}`}
                title={c.accountName ?? "Organización"}
                avatarUrl={c.accountAvatarUrl}
                verified={isVerified(c.accountId)}
                active={c.id === activeId}
              />
            ))}
          </ul>
          {others.length > 0 && (
            <>
              <h2>Escríbele a alguien más</h2>
              <ul>
                {others.map((a) => (
                  <li key={a.id}>
                    <button className="fila" onClick={() => void startConversation(a.id)}>
                      <Avatar name={a.name} url={a.avatarUrl} />
                      <span className="fila-texto">
                        <span>
                          <strong className="recorta">{a.name}</strong>
                          <Seal label="Verificada" />
                        </span>
                        {a.description && (
                          <span className="muted">
                            <span className="recorta">{a.description}</span>
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
        <main className="lienzo">
          <InboxContext.Provider value={{ conversations, isVerified }}>{children}</InboxContext.Provider>
        </main>
      </div>
    </div>
  );
}
