import type {
  Conversation,
  ConversationChangedEvent,
  ConversationReadEvent,
  GetConversationResponse,
  MessageSenderType,
  MessageStatus,
  TypingKind,
} from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { createAblyClient, type AblyRealtimeInstance } from "./ably";
import { apiFetch } from "./api";
import { isNewMessage, withConversation, withNewMessage } from "./conversationList";
import { reportDelivered } from "./delivered";
import { registerTokenSource } from "./messageCache";
import { showTyping } from "./live";
import { clearNotifications, playMessageSound } from "./notifications";

const RANK: Record<MessageStatus, number> = { sent: 0, delivered: 1, read: 2 };

/** What needs the server is asked for together this often, however much happens in between. */
const SYNC_EVERY_MS = 500;
/** More conversations than this to load at once, and the whole list costs less. */
const MAX_SINGLE_LOADS = 3;

/**
 * What an inbox does while it is open, on either side: show in its row what happens in each
 * conversation, keep the ticks true, show who is writing and make a sound. Each inbox counts what is
 * unread itself (`unreadTotal`), since one may show the conversations of both sides.
 * A message brings all that its row needs, so a busy team does not load the list with each one.
 * `channels` are the notification channels to listen to, separated by commas.
 */
export function useInboxEvents({
  channels,
  viewer,
  activeId,
  conversations,
  complete,
  shows = () => true,
  fits = () => true,
  onLoaded,
  setConversations,
  getToken,
  refresh,
}: {
  channels: string;
  viewer: MessageSenderType;
  activeId: string | undefined;
  conversations: Conversation[];
  /** False while `conversations` is the result of a search or the archived ones. */
  complete: boolean;
  /** Whether the conversations of an account belong in the list. */
  shows?: (accountId: string) => boolean;
  /** Whether a conversation belongs in this list as it is now; a customer's requests are listed apart. */
  fits?: (conversation: Conversation) => boolean;
  /** Every conversation loaded because something happened in it, whether it fits or not. */
  onLoaded?: (conversation: Conversation) => void;
  setConversations: (update: (list: Conversation[]) => Conversation[]) => void;
  getToken: () => Promise<string | null>;
  refresh: () => Promise<void>;
}): void {
  const router = useRouter();
  // Realtime handlers outlive a render; they need what is on screen now.
  const now = useRef({ activeId, conversations, complete, shows, fits, onLoaded, getToken, refresh });
  now.current = { activeId, conversations, complete, shows, fits, onLoaded, getToken, refresh };

  // Lets a row of this inbox ask for its thread before it is opened.
  useEffect(() => registerTokenSource(viewer, () => now.current.getToken()), [viewer]);

  useEffect(() => {
    if (!channels) return;
    let client: AblyRealtimeInstance | undefined;
    let closed = false;
    let pending: ReturnType<typeof setTimeout> | undefined;
    let wantsList = false;
    /** Conversations to load, and whether each got a message that deserves a sound. */
    let toLoad = new Map<string, boolean>();
    let arrived = new Map<string, Conversation>();

    async function load(id: string, announce: boolean, token: string | null) {
      const { conversation } = await apiFetch<GetConversationResponse>(`/conversations/${id}`, token);
      const { complete, shows, fits, onLoaded } = now.current;
      if (closed || !shows(conversation.accountId)) return;
      onLoaded?.(conversation);
      if (!fits(conversation)) {
        setConversations((list) => list.filter((c) => c.id !== id));
        return;
      }
      setConversations((list) =>
        list.some((c) => c.id === id) || (complete && !conversation.archived)
          ? withConversation(list, conversation, complete)
          : list,
      );
      if (announce && !conversation.archived && !conversation.muted) void playMessageSound();
      void reportDelivered([conversation], now.current.activeId, token);
    }

    async function sync() {
      pending = undefined;
      const { activeId, getToken, refresh } = now.current;
      const ids = [...toLoad];
      const received = [...arrived.values()];
      const all = wantsList || ids.length > MAX_SINGLE_LOADS;
      toLoad = new Map();
      arrived = new Map();
      wantsList = false;
      if (all) return refresh();
      const token = await getToken();
      if (received.length) void reportDelivered(received, activeId, token);
      await Promise.all(ids.map(([id, announce]) => load(id, announce, token)));
    }
    const syncSoon = () => {
      // Without it the inbox still works; it catches up when moving between threads.
      pending ??= setTimeout(() => void sync().catch(() => {}), SYNC_EVERY_MS);
    };

    const onChange = ({ data }: { data: unknown }) => {
      const event = data as ConversationChangedEvent;
      const { conversationId } = event;
      const { activeId, conversations, complete, shows } = now.current;
      if (!shows(event.accountId)) return;
      const known = conversations.find((c) => c.id === conversationId);

      // Edited or deleted: only the server knows what is left unread.
      if (!isNewMessage(event)) {
        if (known) {
          toLoad.set(conversationId, toLoad.get(conversationId) ?? false);
          syncSoon();
        }
        return;
      }

      const reading = activeId === conversationId && document.visibilityState === "visible";
      const received = event.senderType !== viewer;
      if (received) showTyping(conversationId);
      if (known) {
        setConversations((list) => withNewMessage(list, event, { viewer, reading, sorted: complete }));
        if (received) {
          arrived.set(conversationId, { ...known, lastMessageAt: event.lastMessageAt, unreadCount: 1 });
          syncSoon();
          if (!reading && !known.muted) void playMessageSound();
        }
      } else if (complete) {
        // New, archived, or quiet for so long that it is further down than what is loaded.
        toLoad.set(conversationId, toLoad.get(conversationId) || (received && !reading));
        syncSoon();
      }
    };

    createAblyClient(() => now.current.getToken(), null)
      .then((ably) => {
        if (closed) return ably.close();
        client = ably;
        for (const name of channels.split(",")) {
          const channel = ably.channels.get(name);
          // Not resumed: the list may have changed while this client was not listening, either between
          // loading it and first connecting or during a long disconnection.
          channel.on("attached", ({ resumed }) => {
            if (resumed) return;
            wantsList = true;
            syncSoon();
          });
          channel.subscribe("conversation.created", onChange);
          channel.subscribe("conversation.updated", onChange);
          channel.subscribe("conversation.read", ({ data }) => {
            const { conversationId } = data as ConversationReadEvent;
            setConversations((list) =>
              list.map((c) => (c.id === conversationId && c.unreadCount ? { ...c, unreadCount: 0 } : c)),
            );
          });
          channel.subscribe("conversation.status", ({ data }) => {
            const { conversationId, status } = data as { conversationId: string; status: MessageStatus };
            setConversations((list) =>
              list.map((c) =>
                c.id === conversationId && c.lastMessage && RANK[status] > RANK[c.lastMessage.status]
                  ? { ...c, lastMessage: { ...c.lastMessage, status } }
                  : c,
              ),
            );
          });
          channel.subscribe("typing", ({ data }) => {
            const { conversationId, kind } = data as { conversationId: string; kind: TypingKind };
            showTyping(conversationId, kind);
          });
        }
      })
      .catch(() => {});
    return () => {
      closed = true;
      clearTimeout(pending);
      client?.close();
    };
  }, [channels, viewer, setConversations]);

  // A notification was pressed while this page was open.
  useEffect(() => {
    const container = navigator.serviceWorker;
    if (!container) return;
    const onMessage = ({ data }: MessageEvent<{ type?: string; url?: string }>) => {
      // Only a path of this site: "//host" would leave it.
      if (data?.type === "open" && data.url && /^\/(?!\/)/.test(data.url)) router.push(data.url);
    };
    container.addEventListener("message", onMessage);
    return () => container.removeEventListener("message", onMessage);
  }, [router]);

  useEffect(() => {
    if (activeId) void clearNotifications(activeId);
  }, [activeId]);

}

/** What the tab's title and the app's badge count: unread messages in the conversations that are not muted or open. */
export function unreadTotal(conversations: Conversation[], activeId: string | undefined): number {
  return conversations.reduce(
    (sum, c) => sum + (c.muted || c.id === activeId ? 0 : c.unreadCount || (c.markedUnread ? 1 : 0)),
    0,
  );
}
