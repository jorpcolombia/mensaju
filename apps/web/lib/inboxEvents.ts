import type { Conversation, MessageSenderType, MessageStatus, TypingKind } from "@messages/shared-types";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { createAblyClient, type AblyRealtimeInstance } from "./ably";
import { showTyping } from "./live";
import { clearNotifications, playMessageSound, useUnreadBadge } from "./notifications";

const RANK: Record<MessageStatus, number> = { sent: 0, delivered: 1, read: 2 };

/**
 * What an inbox does while it is open, on either side: reload when something happens in any of its
 * conversations, keep the ticks true, show who is writing, make a sound and count what is unread.
 * `channels` are the notification channels to listen to, separated by commas.
 */
export function useInboxEvents({
  channels,
  viewer,
  activeId,
  conversations,
  complete,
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
  setConversations: (update: (list: Conversation[]) => Conversation[]) => void;
  getToken: () => Promise<string | null>;
  refresh: () => Promise<void>;
}): void {
  const router = useRouter();
  // Realtime handlers outlive a render; they need what is on screen now.
  const now = useRef({ activeId, conversations, getToken, refresh });
  now.current = { activeId, conversations, getToken, refresh };

  useEffect(() => {
    if (!channels) return;
    let client: AblyRealtimeInstance | undefined;
    let closed = false;
    let pending: ReturnType<typeof setTimeout> | undefined;
    /** Several things can happen at once; one reload covers them. */
    const reload = () => {
      pending ??= setTimeout(() => {
        pending = undefined;
        now.current.refresh().catch(() => {});
      }, 150);
    };

    const onChange = (isNew: boolean) => ({ data }: { data: unknown }) => {
      const { conversationId, senderType } = data as { conversationId: string; senderType?: MessageSenderType };
      reload();
      // An edited or deleted message comes without its sender: nothing new to announce.
      if (!senderType || senderType === viewer) return;
      showTyping(conversationId);
      const { activeId, conversations } = now.current;
      const reading = activeId === conversationId && document.visibilityState === "visible";
      // Those not in the list are archived, or have been quiet for long.
      const known = conversations.find((c) => c.id === conversationId);
      if (!reading && (isNew || (known && !known.muted))) void playMessageSound();
    };

    createAblyClient(() => now.current.getToken(), null)
      .then((ably) => {
        if (closed) return ably.close();
        client = ably;
        // Connected again: the list may have changed meanwhile.
        let connected = false;
        ably.connection.on("connected", () => {
          if (connected) reload();
          connected = true;
        });
        for (const name of channels.split(",")) {
          const channel = ably.channels.get(name);
          channel.subscribe("conversation.created", onChange(true));
          channel.subscribe("conversation.updated", onChange(false));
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
      // Without realtime the inbox still works; it catches up when moving between threads.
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
      if (data?.type === "open" && data.url?.startsWith("/")) router.push(data.url);
    };
    container.addEventListener("message", onMessage);
    return () => container.removeEventListener("message", onMessage);
  }, [router]);

  useEffect(() => {
    if (activeId) void clearNotifications(activeId);
  }, [activeId]);

  useUnreadBadge(
    complete
      ? conversations.reduce((sum, c) => sum + (c.muted || c.id === activeId ? 0 : (c.unreadCount ?? 0)), 0)
      : null,
  );
}
