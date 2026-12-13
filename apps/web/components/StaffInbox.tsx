"use client";

import { useAuth } from "@clerk/nextjs";
import type {
  Conversation,
  ListConversationsResponse,
  MeResponse,
  MyAccount,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createAblyClient, type AblyRealtimeInstance } from "../lib/ably";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { ConversationRow } from "./ConversationRow";
import { NewMessage } from "./NewMessage";
import { StaffBar } from "./StaffBar";

const InboxContext = createContext<Conversation[]>([]);
/** The conversations the inbox has loaded, so the open thread can label itself. */
export const useInbox = () => useContext(InboxContext);

/** The API does not tell staff who the customer is, so threads get a short stable label. */
export const customerCode = (customerId: string) => customerId.slice(-4).toUpperCase();
export const customerLabel = (customerId: string) => `Cliente ${customerCode(customerId)}`;

/** Staff messenger: every readable conversation on the left, the open thread on the right. */
export function StaffInbox({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const { id: activeId } = useParams<{ id?: string }>();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [accounts, setAccounts] = useState<MyAccount[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [composing, setComposing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ablyRef = useRef<AblyRealtimeInstance | null>(null);

  async function refresh() {
    const token = await getToken();
    const page = await apiFetch<ListConversationsResponse>("/conversations", token);
    setConversations(page.conversations);
    setNextCursor(page.nextCursor);
  }

  async function loadMore() {
    if (!nextCursor) return;
    try {
      const token = await getToken();
      const page = await apiFetch<ListConversationsResponse>(
        `/conversations?before=${encodeURIComponent(nextCursor)}`,
        token,
      );
      setConversations((prev) => [...prev, ...page.conversations]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  // Accounts first (it creates the local user on first sign-in), then the threads. Also
  // reloads when moving between threads, so the unread counts stay true.
  useEffect(() => {
    void (async () => {
      try {
        if (!loaded) {
          const me = await apiFetch<MeResponse>("/users/me", await getToken());
          setAccounts(me.accounts);
        }
        await refresh();
      } catch (err) {
        setError(friendlyError(err, "No pudimos cargar tus mensajes. Recarga la página."));
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    const readable = accounts.filter((a) => a.permissions.includes("messages:read"));
    if (readable.length === 0) return;
    let cancelled = false;
    void createAblyClient(getToken).then((ably) => {
      if (cancelled) {
        ably.close();
        return;
      }
      ablyRef.current = ably;
      for (const account of readable) {
        const channel = ably.channels.get(`account:${account.id}:notifications`);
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
  }, [accounts]);

  const sendable = accounts.filter((a) => a.permissions.includes("messages:send"));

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
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {composing && <NewMessage accounts={sendable} onSent={() => setComposing(false)} />}
          {!loaded && <p className="muted">Cargando…</p>}
          {loaded && !error && conversations.length === 0 && !composing && (
            <p className="muted">
              {accounts.length === 0 ? (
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
                title={customerLabel(c.customerId)}
                avatarName={customerCode(c.customerId)}
                via={c.accountName}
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
          <InboxContext.Provider value={conversations}>{children}</InboxContext.Provider>
        </main>
      </div>
    </div>
  );
}
