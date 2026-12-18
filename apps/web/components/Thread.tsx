"use client";

import {
  DELETE_WINDOW_MS,
  EDIT_WINDOW_MS,
  messagePreview,
  translatePreview,
  type EditMessageRequest,
  type ListMessagesResponse,
  type ListStarredMessagesResponse,
  type ConversationNote,
  type Message,
  type MessagePoll,
  type MessageReactions,
  type MessageResponse,
  type ReactToMessageRequest,
  type ReactToMessageResponse,
  type VotePollRequest,
  type VotePollResponse,
} from "@messages/shared-types";
import dynamic from "next/dynamic";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { apiFetch } from "../lib/api";
import { createAblyClient, type AblyChannel, type AblyRealtimeInstance } from "../lib/ably";
import { friendlyError } from "../lib/errors";
import { formatDay } from "../lib/labels";
import { cacheMessages, cachedMessages, sessionOwner, takePrefetched } from "../lib/messageCache";
import { showOnline } from "../lib/live";
import {
  EMPTY_LIST,
  withChange,
  withLatest,
  withMessage,
  withOlder,
  withStatuses,
  withUpdated,
  type MessageList,
} from "../lib/messageList";
import { dropMessage, sendMessage, useOutbox } from "../lib/outbox";
import { useStickers } from "../lib/stickers";
import { useStableCallback } from "../lib/useLatest";
import { Composer, type ComposerExtra, type ComposerHandle, type ComposerQuickReply, type Panel } from "./Composer";
import { ContactDialog } from "./ContactDialog";
import { ConversationInfo } from "./ConversationInfo";
import { ChevronIcon, ClockIcon, EditIcon, ListIcon, TimerIcon, MapPinIcon, PollIcon, UserIcon } from "./Icons";
import { ScheduleDialog, ScheduledBar, useScheduled } from "./ScheduledMessages";
import { DisappearingBar, DisappearingDialog, disappearLabel, useDisappearing } from "./Ephemeral";
import { NoteDialog, NoteItem, useNotes } from "./Notes";
import { InteractiveDialog } from "./InteractiveDialog";
import { MessageBubble, OutgoingBubble, Quote } from "./MessageBubble";
import { MessageMenu } from "./MessageMenu";
import { ThreadSearch } from "./ThreadSearch";
import { useT } from "./I18n";

// Opened by a few people a few times: their code loads when first shown, not with every thread.
const LocationDialog = dynamic(() => import("./LocationDialog").then((m) => m.LocationDialog));
const ForwardDialog = dynamic(() => import("./ForwardDialog").then((m) => m.ForwardDialog));
const PollDialog = dynamic(() => import("./PollDialog").then((m) => m.PollDialog));
const MediaViewer = dynamic(() => import("./MediaViewer").then((m) => m.MediaViewer));

/** Whether someone can be looking at the page. */
function useVisible() {
  return useSyncExternalStore(
    (notify) => {
      document.addEventListener("visibilitychange", notify);
      return () => document.removeEventListener("visibilitychange", notify);
    },
    () => document.visibilityState === "visible",
    () => false,
  );
}

/**
 * One conversation thread, shared by the org console (agent session) and the
 * customer app (customer JWT). `getToken` supplies whichever credential applies,
 * `viewer` decides which side's messages show delivery status, and `peerName` is
 * what the other side is called in quotes.
 */
export function Thread({
  conversationId,
  getToken: currentGetToken,
  viewer,
  peerName,
  sendableAccounts,
  searching,
  onSearchEnd,
  infoOpen = false,
  onInfoClose,
  banner,
  canWrite = true,
  quickReplies,
  markedFrom,
  onMarkUnread,
}: {
  conversationId: string;
  getToken: () => Promise<string | null>;
  viewer: "agent" | "customer";
  peerName: string;
  /** For staff, the accounts they may forward messages from. */
  sendableAccounts?: string[];
  searching: boolean;
  onSearchEnd: () => void;
  /** Shows what the conversation keeps: media, documents, links and the reader's stars. */
  infoOpen?: boolean;
  onInfoClose?: () => void;
  /** Shown above the composer: a message request, or a block. */
  banner?: ReactNode;
  /** False hides the composer, e.g. when the customer blocked the account. */
  canWrite?: boolean;
  /** For staff, the account's saved texts, written with "/". */
  quickReplies?: ComposerQuickReply[];
  /** The reader marked it unread from this message on: the divider goes there. */
  markedFrom?: string;
  /** Leaves the conversation unread from one message on (one the other party wrote), and the thread with it. */
  onMarkUnread?: (messageId: string) => Promise<void>;
}) {
  const t = useT();
  const [list, setList] = useState<MessageList>(EMPTY_LIST);
  const { messages, olderCursor, loaded } = list;
  const outgoing = useOutbox(conversationId);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [forwarding, setForwarding] = useState<Message | null>(null);
  /** The s3Key of the photo or video on the whole screen. */
  const [viewing, setViewing] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  /** A dialog that writes something besides text and files. */
  const [composing, setComposing] = useState<
    "location" | "contact" | "poll" | "interactive" | "schedule" | "disappearing" | "note" | null
  >(null);
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  /** The ids of the messages the reader starred. */
  const [starred, setStarred] = useState<Set<string>>(() => new Set());
  const [target, setTarget] = useState<string | null>(null);
  /** The first message that had not been read on arriving here, and how many there were. */
  const [unread, setUnread] = useState<{ id: string; count: number } | null>(null);
  const [away, setAway] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** What screen readers say when the other side writes; the list itself is not a live region. */
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);
  const visible = useVisible();

  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const channelRef = useRef<AblyChannel | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const olderRef = useRef<HTMLButtonElement>(null);
  const composerRef = useRef<ComposerHandle>(null);

  const getToken = useStableCallback(currentGetToken);
  const announce = useStableCallback((message: Message) =>
    setAnnouncement(
      t("Mensaje nuevo de {0}: {1}", peerName, translatePreview(messagePreview(message), t.language)),
    ),
  );

  const menuMessage = menu && messages.find((m) => m.id === menu.id);
  const stickers = useStickers(conversationId, getToken, panel === "stickers" || Boolean(menuMessage?.sticker));
  const scheduled = useScheduled(conversationId, getToken, viewer === "agent" && canWrite);
  const [disappearAfter, setDisappearAfter] = useDisappearing(conversationId, getToken);
  const notes = useNotes(conversationId, getToken, viewer === "agent");
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const reloadScheduledRef = useRef(scheduled.reload);
  reloadScheduledRef.current = scheduled.reload;

  // ---- Scroll: stay on the newest message, unless the reader went up ----

  /** Distance from the bottom before the last render: 0 keeps the newest message in view. */
  const fromBottomRef = useRef(0);
  const firstIdRef = useRef<string | undefined>(undefined);
  const firstId = messages[0]?.id;

  const toBottom = useCallback((distance = 0) => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight - el.clientHeight - distance;
  }, []);

  // Starts where the reader had left off.
  const unreadId = unread?.id;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const divider = document.getElementById("sin-leer");
    if (!unreadId || !el || !divider) return;
    el.scrollTop = divider.offsetTop - 24;
    rememberScroll();
  }, [unreadId]);

  useLayoutEffect(() => {
    // Older messages on top push the rest down; new ones below do not move the reader.
    if (fromBottomRef.current === 0 || firstIdRef.current !== firstId) toBottom(fromBottomRef.current);
    firstIdRef.current = firstId;
  }, [messages, outgoing, firstId, toBottom]);

  // Photos, the panel and the phone's keyboard change the space without a new message.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (fromBottomRef.current === 0) toBottom();
    });
    observer.observe(scrollRef.current!);
    observer.observe(listRef.current!);
    return () => observer.disconnect();
  }, [toBottom]);

  function rememberScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.clientHeight - el.scrollTop;
    fromBottomRef.current = distance < 60 ? 0 : distance;
    setAway(distance > 300);
  }

  // ---- Loading ----

  const fetchPage = useCallback(
    async (query: Record<string, string> = {}) =>
      apiFetch<ListMessagesResponse>(
        `/conversations/${conversationId}/messages?${new URLSearchParams(query)}`,
        await getToken(),
      ),
    [conversationId, getToken],
  );
  const arrived = useRef(false);
  const loadLatest = useCallback(async () => {
    // The first time, a page asked for when the pointer reached its row may be on its way already.
    const prefetched = arrived.current ? null : takePrefetched(conversationId, viewer);
    const page = (prefetched && (await prefetched.catch(() => null))) || (await fetchPage());
    setList((current) => withLatest(current, page));
    if (arrived.current) return;
    arrived.current = true;
    const waiting = page.messages.filter((m) => m.senderType !== viewer && m.status !== "read" && !m.deletedAt);
    if (waiting[0]) setUnread({ id: waiting[0].id, count: waiting.length });
  }, [conversationId, fetchPage, viewer]);

  // Opening it clears the mark, so the first message it named is kept for the divider.
  const markedRef = useRef<{ id: string; shown: boolean } | null>(null);
  if (markedFrom && !markedRef.current) markedRef.current = { id: markedFrom, shown: false };
  useEffect(() => {
    const mark = markedRef.current;
    if (!loaded || !mark || mark.shown) return;
    mark.shown = true;
    const from = messages.findIndex((m) => m.id === mark.id);
    if (from < 0) return;
    const since = messages.slice(from).filter((m) => m.senderType !== viewer && !m.deletedAt);
    // Messages that were never read may start earlier; the divider goes on the first.
    setUnread((unread) => {
      const before = unread ? messages.findIndex((m) => m.id === unread.id) : -1;
      return unread && before >= 0 && before < from ? unread : { id: mark.id, count: since.length };
    });
  }, [loaded, messages, viewer, markedFrom]);

  async function markUnread(message: Message) {
    try {
      await onMarkUnread!(message.id);
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
    }
  }

  /** Whose copy of this thread the tab keeps; known once the session's token is. */
  const [owner, setOwner] = useState<string | null>(null);
  const failedRef = useRef(false);
  useEffect(() => {
    let current = true;
    void (async () => {
      const owner = sessionOwner(await getToken(), viewer);
      if (!current) return;
      setOwner(owner);
      if (failedRef.current) return;
      // What was seen last time shows until the server answers; its answer replaces it.
      const cached = cachedMessages(owner, conversationId);
      if (cached?.length) setList((list) => (list.loaded || list.messages.length ? list : { ...list, messages: cached }));
    })().catch(() => {});
    return () => {
      current = false;
    };
  }, [conversationId, getToken, viewer]);
  useEffect(() => {
    if (loaded) cacheMessages(owner, conversationId, messages);
  }, [loaded, messages, owner, conversationId]);

  useEffect(() => {
    loadLatest().catch((err) => {
      // What the tab kept is not shown as if the server had confirmed it.
      failedRef.current = true;
      setList((list) => (list.loaded ? list : EMPTY_LIST));
      setError(friendlyError(t, err, t("No pudimos cargar la conversación. Recarga la página.")));
    });
  }, [t, loadLatest]);

  const loadingOlder = useRef(false);
  const loadOlder = useCallback(async () => {
    if (!olderCursor || loadingOlder.current) return;
    loadingOlder.current = true;
    try {
      const page = await fetchPage({ before: olderCursor });
      setList((current) => withOlder(current, page));
    } catch (err) {
      setError(friendlyError(t, err));
    } finally {
      loadingOlder.current = false;
    }
  }, [t, olderCursor, fetchPage]);

  // They load before the reader gets to the top. The button stays for when that fails.
  useEffect(() => {
    if (!olderCursor) return;
    const observer = new IntersectionObserver(([entry]) => entry!.isIntersecting && void loadOlder(), {
      root: scrollRef.current,
      rootMargin: "800px 0px 0px 0px",
    });
    observer.observe(olderRef.current!);
    return () => observer.disconnect();
  }, [olderCursor, loadOlder]);

  /** Goes to a message, bringing it and everything after it if it is not here yet. */
  async function goTo(messageId: string) {
    try {
      if (!messages.some((m) => m.id === messageId)) {
        if (!olderCursor) return;
        const page = await fetchPage({ before: olderCursor, until: messageId });
        setList((current) => withOlder(current, page));
      }
      setTarget(messageId);
    } catch (err) {
      setError(friendlyError(t, err));
    }
  }
  useEffect(() => {
    if (!target) return;
    document.getElementById(`mensaje-${target}`)?.scrollIntoView({ block: "center" });
    const timer = setTimeout(() => setTarget(null), 1600);
    return () => clearTimeout(timer);
  }, [target]);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const { messages } = await apiFetch<ListStarredMessagesResponse>(
          `/conversations/${conversationId}/starred`,
          await getToken(),
        );
        if (current) setStarred(new Set(messages.map((m) => m.id)));
      } catch {
        // Without them the thread still works; the stars show on the next visit.
      }
    })();
    return () => {
      current = false;
    };
  }, [conversationId, getToken]);

  async function star(message: Message, on: boolean) {
    const change = (add: boolean) =>
      setStarred((set) => {
        const next = new Set(set);
        if (add) next.add(message.id);
        else next.delete(message.id);
        return next;
      });
    change(on);
    try {
      await apiFetch(`/messages/${message.id}/star`, await getToken(), { method: on ? "PUT" : "DELETE" });
    } catch (err) {
      change(!on);
      setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
    }
  }

  // ---- Realtime ----

  useEffect(() => {
    let closed = false;
    let ably: AblyRealtimeInstance | undefined;
    const isPeer = ({ clientId }: { clientId: string }) => clientId.startsWith("customer:") === (viewer === "agent");
    const connect = async () => {
      const client = await createAblyClient(getToken, conversationId);
      if (closed) return client.close();
      ably = client;
      const channel = ably.channels.get(`conversation:${conversationId}`);
      channelRef.current = channel;

      channel.subscribe("message.new", (msg) => {
        const message = msg.data as Message;
        setList((current) => withMessage(current, message));
        if (message.senderType !== viewer) announce(message);
        // A scheduled one went out: it leaves the list of those waiting.
        if (message.clientId?.startsWith("scheduled-")) void reloadScheduledRef.current().catch(() => {});
      });
      if (viewer === "agent") {
        const team = client.channels.get(`conversation:${conversationId}:team`);
        team.subscribe("note.created", (msg) => notesRef.current.added(msg.data as ConversationNote));
        team.subscribe("note.deleted", (msg) => notesRef.current.removed((msg.data as { noteId: string }).noteId));
      }
      channel.subscribe("message.expired", (msg) => {
        const { messageId } = msg.data as { messageId: string };
        setList((current) => ({ ...current, messages: current.messages.filter((m) => m.id !== messageId) }));
      });
      channel.subscribe("conversation.disappearing", (msg) =>
        setDisappearAfter((msg.data as { disappearAfterMs: number | null }).disappearAfterMs ?? undefined),
      );
      channel.subscribe("message.updated", (msg) => setList((current) => withUpdated(current, msg.data as Message)));
      channel.subscribe("message.status", (msg) => {
        const { id, status, deliveredAt, readAt } = msg.data as Message;
        setList((current) => withStatuses(current, [id], status, { deliveredAt, readAt }));
      });
      channel.subscribe("messages.delivered", (msg) => {
        const { messageIds, deliveredAt } = msg.data as { messageIds: string[]; deliveredAt: string };
        setList((current) => withStatuses(current, messageIds, "delivered", { deliveredAt }));
      });
      channel.subscribe("messages.read", (msg) => {
        const { messageIds, readAt } = msg.data as { messageIds: string[]; readAt: string };
        setList((current) => withStatuses(current, messageIds, "read", { readAt }));
      });
      channel.subscribe("message.reaction", (msg) => {
        const { messageId, reactions } = msg.data as { messageId: string; reactions: MessageReactions };
        setList((current) => withChange(current, messageId, { reactions }));
      });
      // Not resumed: something may have been sent while this client was not listening, either
      // before it first connected or during a long disconnection.
      channel.on("attached", ({ resumed }) => {
        if (!resumed) loadLatest().catch(() => {});
      });

      const checkPeer = async () => {
        const present = await channel.presence.get();
        if (!closed) showOnline(conversationId, present.some(isPeer));
      };
      await channel.presence.subscribe(() => void checkPeer().catch(() => {}));
      if (visibleRef.current) await channel.presence.enter();
      await checkPeer();
    };
    // Without realtime the thread still works; messages show up on the next visit.
    connect().catch(() => {});

    return () => {
      closed = true;
      channelRef.current = null;
      ably?.close();
      showOnline(conversationId, false);
    };
  }, [conversationId, getToken, loadLatest, setDisappearAfter, viewer, announce]);

  // "En línea" means looking at the conversation.
  useEffect(() => {
    const presence = channelRef.current?.presence;
    void (visible ? presence?.enter() : presence?.leave())?.catch(() => {});
  }, [visible]);

  // Read means seen: not while the tab is in the background.
  const lastUnread = messages.findLast((m) => m.senderType !== viewer && m.status !== "read")?.id;
  useEffect(() => {
    if (!visible || !lastUnread) return;
    void (async () => {
      try {
        await apiFetch(`/conversations/${conversationId}/read`, await getToken(), { method: "POST" });
      } catch {
        // Best effort (e.g. offline): the next message or visit marks them again.
      }
    })();
  }, [visible, lastUnread, conversationId, getToken]);

  // ---- Writing ----

  // A message the API already stored moves from the outbox to the list.
  useEffect(() => {
    for (const item of outgoing) {
      if (!item.sent) continue;
      const { sent } = item;
      setList((current) => withMessage(current, sent));
      dropMessage(item);
    }
  }, [outgoing]);
  const pending = useMemo(() => {
    const stored = new Set(messages.map((m) => m.clientId));
    return outgoing.filter((m) => !stored.has(m.clientId));
  }, [messages, outgoing]);

  function send(content: Parameters<typeof sendMessage>[1]) {
    setError(null);
    setUnread(null);
    fromBottomRef.current = 0;
    sendMessage(
      conversationId,
      {
        ...content,
        replyTo: replyTo
          ? { messageId: replyTo.id, senderType: replyTo.senderType, preview: messagePreview(replyTo) }
          : undefined,
      },
      currentGetToken,
    );
    setReplyTo(null);
  }

  /** Shows a change at once and takes it back if the API does not accept it. */
  async function change(message: Message, shown: Partial<Message>, request: RequestInit, problem: string) {
    setError(null);
    setList((current) => withChange(current, message.id, shown));
    try {
      const { message: saved } = await apiFetch<MessageResponse>(`/messages/${message.id}`, await getToken(), request);
      setList((current) => withUpdated(current, saved));
    } catch (err) {
      setList((current) => withChange(current, message.id, message));
      setError(friendlyError(t, err, problem));
    }
  }
  function saveEdit(text: string) {
    const message = editing!;
    setEditing(null);
    if (text === message.text) return;
    const body: EditMessageRequest = { text };
    void change(
      message,
      { text, editedAt: new Date().toISOString() },
      { method: "PATCH", body: JSON.stringify(body) },
      t("No pudimos cambiar el mensaje. Inténtalo de nuevo."),
    );
  }
  const remove = (message: Message) =>
    void change(
      message,
      { deletedAt: new Date().toISOString() },
      { method: "DELETE" },
      t("No pudimos eliminar el mensaje. Inténtalo de nuevo."),
    );

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function react(message: Message, emoji: string | null) {
    const before = message.reactions;
    const show = (reactions?: MessageReactions) => setList((current) => withChange(current, message.id, { reactions }));
    show({ ...before, [viewer]: emoji ?? undefined });
    try {
      const body: ReactToMessageRequest = { emoji };
      const { reactions } = await apiFetch<ReactToMessageResponse>(
        `/messages/${message.id}/reaction`,
        await getToken(),
        { method: "PUT", body: JSON.stringify(body) },
      );
      show(reactions);
    } catch (err) {
      show(before);
      setError(friendlyError(t, err, t("No pudimos guardar tu reacción. Inténtalo de nuevo.")));
    }
  }

  /** The customer answers a team's buttons or list with the option they tap. */
  function tap(message: Message, optionId: string) {
    const option = message.interactive?.options.find((o) => o.id === optionId);
    if (!option) return;
    setError(null);
    fromBottomRef.current = 0;
    sendMessage(
      conversationId,
      {
        text: option.title,
        interactiveReply: { messageId: message.id, optionId },
        replyTo: { messageId: message.id, senderType: message.senderType, preview: messagePreview(message) },
      },
      currentGetToken,
    );
  }

  async function vote(message: Message, optionIds: string[]) {
    const before = message.poll!;
    const show = (poll: MessagePoll) => setList((current) => withChange(current, message.id, { poll }));
    const votes = { ...before.votes };
    if (optionIds.length) votes[viewer] = optionIds;
    else delete votes[viewer];
    show({ ...before, votes });
    try {
      const body: VotePollRequest = { optionIds };
      const { poll } = await apiFetch<VotePollResponse>(`/messages/${message.id}/vote`, await getToken(), {
        method: "PUT",
        body: JSON.stringify(body),
      });
      show(poll);
    } catch (err) {
      show(before);
      setError(friendlyError(t, err, t("No pudimos guardar tu voto. Inténtalo de nuevo.")));
    }
  }

  const closeViewer = useCallback(() => setViewing(null), []);
  const extras: ComposerExtra[] = [
    { key: "location", label: t("Ubicación"), icon: <MapPinIcon />, onPick: () => setComposing("location") },
    { key: "contact", label: t("Contacto"), icon: <UserIcon />, onPick: () => setComposing("contact") },
    { key: "poll", label: t("Encuesta"), icon: <PollIcon />, onPick: () => setComposing("poll") },
    {
      key: "disappearing",
      label: disappearAfter ? t("Mensajes temporales: {0}", disappearLabel(t, disappearAfter)) : t("Mensajes temporales"),
      icon: <TimerIcon />,
      onPick: () => setComposing("disappearing"),
    },
    ...(viewer === "agent"
      ? [
          { key: "interactive", label: t("Botones o lista"), icon: <ListIcon />, onPick: () => setComposing("interactive") },
          { key: "schedule", label: t("Programar mensaje"), icon: <ClockIcon />, onPick: () => setComposing("schedule") },
          { key: "note", label: t("Nota interna"), icon: <EditIcon />, onPick: () => setComposing("note") },
        ]
      : []),
  ];
  const authorOf = useCallback(
    (senderType: Message["senderType"]) => (senderType === viewer ? t("Tú") : peerName),
    [viewer, t, peerName],
  );
  // Stable, so that a message's bubble only renders again when the message changes.
  const openMenu = useCallback((id: string, anchor: HTMLElement) => setMenu({ id, anchor }), []);
  const quote = useStableCallback((id: string) => void goTo(id));
  const tapOption = useStableCallback(tap);
  const castVote = useStableCallback((message: Message, optionIds: string[]) => void vote(message, optionIds));
  const menuIsMine = menuMessage?.senderType === viewer;
  const menuAge = menuMessage ? Date.now() - Date.parse(menuMessage.createdAt) : 0;
  // The team's notes go among the messages by time, from the oldest message loaded on.
  const since = olderCursor ? messages[0]?.createdAt : undefined;
  const rows = useMemo(() => {
    const list: {
      key: string;
      message: Message | null;
      pending: (typeof pending)[number] | null;
      note?: ConversationNote;
    }[] = [
      ...[
        ...messages.map((message) => ({ key: message.id, message, pending: null })),
        ...notes.notes
          .filter((note) => !since || note.createdAt >= since)
          .map((note) => ({ key: `note-${note.id}`, message: null, pending: null, note })),
      ].sort((a, b) => ((a.message ?? a.note)!.createdAt < (b.message ?? b.note)!.createdAt ? -1 : 1)),
      ...pending.map((item) => ({ key: item.clientId, message: null, pending: item })),
    ];
    return list;
  }, [messages, notes.notes, pending, since]);
  const rowAt = (row: (typeof rows)[number]) => (row.message ?? row.note ?? row.pending)!.createdAt;

  return (
    <div
      className={dropping ? "hilo soltando" : "hilo"}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(e) => {
        if (!dropping) return;
        e.preventDefault();
        setDropping(false);
        composerRef.current?.attach(Array.from(e.dataTransfer.files));
      }}
    >
      {dropping && <p className="soltar">{t("Suelta aquí los archivos para enviarlos")}</p>}
      {searching && (
        <ThreadSearch
          conversationId={conversationId}
          getToken={getToken}
          onGo={(id) => void goTo(id)}
          onClose={onSearchEnd}
        />
      )}
      <div className="hilo-mensajes" ref={scrollRef} onScroll={rememberScroll}>
        {olderCursor && (
          <button type="button" ref={olderRef} className="btn small anteriores" onClick={() => void loadOlder()}>
            {t("Ver mensajes anteriores")}
          </button>
        )}
        {rows.length === 0 && !error && (
          <p className="hilo-vacio">{loaded ? t("Escribe el primer mensaje de esta conversación.") : t("Cargando…")}</p>
        )}
        <ol ref={listRef}>
          {rows.map(({ key, message, pending: item, note }, i) => {
            const createdAt = rowAt(rows[i]!);
            const prev = rows[i - 1];
            const prevAt = prev && rowAt(prev);
            const newDay = !prevAt || formatDay(t, prevAt) !== formatDay(t, createdAt);
            const sender = message?.senderType ?? viewer;
            const changes = Boolean(prev) && !newDay && (prev!.message?.senderType ?? viewer) !== sender;
            return (
              <Fragment key={key}>
                {newDay && <li className="dia">{formatDay(t, createdAt)}</li>}
                {message && message.id === unread?.id && (
                  <li id="sin-leer" className="dia sin-leer-aviso">
                    {unread.count === 1 ? t("1 mensaje sin leer") : t("{0} mensajes sin leer", unread.count)}
                  </li>
                )}
                {note ? (
                  <NoteItem note={note} getToken={getToken} onRemoved={() => notes.removed(note.id)} />
                ) : message ? (
                  <MessageBubble
                    message={message}
                    mine={sender === viewer}
                    starred={starred.has(message.id)}
                    changes={changes}
                    highlighted={message.id === target}
                    authorOf={authorOf}
                    getToken={getToken}
                    onMenu={openMenu}
                    onQuote={quote}
                    onOpenMedia={setViewing}
                    viewer={viewer}
                    peerName={peerName}
                    onTap={tapOption}
                    onVote={castVote}
                  />
                ) : (
                  <OutgoingBubble message={item!} changes={changes} authorOf={authorOf} />
                )}
              </Fragment>
            );
          })}
        </ol>
      </div>
      {away && (
        <button
          type="button"
          className="redondo bajar"
          aria-label={t("Ir al mensaje más reciente")}
          onClick={() => toBottom()}
        >
          <ChevronIcon />
        </button>
      )}
      {menu && menuMessage && !menuMessage.deletedAt && (
        <MessageMenu
          message={menuMessage}
          anchor={menu.anchor}
          mine={menuIsMine}
          reaction={menuMessage.reactions?.[viewer]}
          favorite={stickers.data?.favorites.some((s) => s.id === menuMessage.sticker?.id)}
          onReact={(emoji) => void react(menuMessage, emoji)}
          onReply={() => {
            setEditing(null);
            setReplyTo(menuMessage);
            composerRef.current?.focus();
          }}
          onForward={() => setForwarding(menuMessage)}
          starred={starred.has(menuMessage.id)}
          onStar={(on) => void star(menuMessage, on)}
          onMarkUnread={onMarkUnread && !menuIsMine ? () => void markUnread(menuMessage) : undefined}
          onEdit={
            menuIsMine && menuMessage.text && menuAge < EDIT_WINDOW_MS
              ? () => {
                  setReplyTo(null);
                  setEditing(menuMessage);
                }
              : undefined
          }
          onDelete={menuIsMine && menuAge < DELETE_WINDOW_MS ? () => remove(menuMessage) : undefined}
          onFavorite={(favorite) =>
            void stickers
              .setFavorite(menuMessage.sticker!, favorite)
              .catch((err) =>
                setError(friendlyError(t, err, t("No pudimos cambiar tus favoritos. Inténtalo de nuevo."))),
              )
          }
          onClose={() => setMenu(null)}
        />
      )}

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <p className="anuncio" role="status">
        {notice}
      </p>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
      {banner}
      {canWrite && <DisappearingBar afterMs={disappearAfter} onOpen={() => setComposing("disappearing")} />}
      {canWrite && viewer === "agent" && (
        <ScheduledBar
          scheduled={scheduled.scheduled}
          getToken={getToken}
          onChange={() => void scheduled.reload().catch(() => {})}
        />
      )}
      {canWrite && <Composer
        ref={composerRef}
        quickReplies={quickReplies}
        conversationId={conversationId}
        getToken={getToken}
        stickers={stickers}
        panel={panel}
        onPanel={setPanel}
        context={
          editing ? (
            <Quote author={t("Editar mensaje")} reply={{ preview: messagePreview(editing) }} />
          ) : (
            replyTo && <Quote author={authorOf(replyTo.senderType)} reply={{ preview: messagePreview(replyTo) }} />
          )
        }
        editing={editing}
        onCancelContext={() => {
          setReplyTo(null);
          setEditing(null);
        }}
        onSend={send}
        onEdit={saveEdit}
        onProblem={setError}
        extras={extras}
      />}
      {composing === "location" && (
        <LocationDialog onSend={(location) => send({ location })} onClose={() => setComposing(null)} />
      )}
      {composing === "note" && (
        <NoteDialog
          conversationId={conversationId}
          getToken={getToken}
          onAdded={notes.added}
          onClose={() => setComposing(null)}
        />
      )}
      {composing === "disappearing" && (
        <DisappearingDialog
          conversationId={conversationId}
          afterMs={disappearAfter}
          getToken={getToken}
          onSaved={setDisappearAfter}
          onClose={() => setComposing(null)}
        />
      )}
      {composing === "schedule" && (
        <ScheduleDialog
          conversationId={conversationId}
          getToken={getToken}
          onDone={() => void scheduled.reload().catch(() => {})}
          onClose={() => setComposing(null)}
        />
      )}
      {composing === "poll" && <PollDialog onSend={(poll) => send({ poll })} onClose={() => setComposing(null)} />}
      {composing === "interactive" && (
        <InteractiveDialog onSend={(content) => send(content)} onClose={() => setComposing(null)} />
      )}
      {composing === "contact" && (
        <ContactDialog onSend={(contact) => send({ contact })} onClose={() => setComposing(null)} />
      )}
      {viewing && (
        <MediaViewer
          messages={messages}
          start={viewing}
          authorOf={authorOf}
          getToken={getToken}
          onClose={closeViewer}
        />
      )}
      {infoOpen && (
        <ConversationInfo
          staff={viewer === "agent"}
          conversationId={conversationId}
          getToken={getToken}
          authorOf={authorOf}
          onGo={(id) => void goTo(id)}
          onClose={() => onInfoClose?.()}
        />
      )}
      {forwarding && (
        <ForwardDialog
          message={forwarding}
          viewer={viewer}
          sendableAccounts={sendableAccounts}
          getToken={getToken}
          onSent={() => setNotice(t("Mensaje reenviado."))}
          onClose={() => setForwarding(null)}
        />
      )}
    </div>
  );
}
