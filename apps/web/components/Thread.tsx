"use client";

import {
  messagePreview,
  type ListMessagesResponse,
  type Message,
  type MessageReactions,
  type ReactToMessageRequest,
  type ReactToMessageResponse,
} from "@messages/shared-types";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { apiFetch } from "../lib/api";
import { createAblyClient, type AblyRealtimeInstance } from "../lib/ably";
import { friendlyError } from "../lib/errors";
import { formatDay } from "../lib/labels";
import {
  EMPTY_LIST,
  withChange,
  withLatest,
  withMessage,
  withOlder,
  withStatuses,
  type MessageList,
} from "../lib/messageList";
import { dropMessage, sendMessage, useOutbox } from "../lib/outbox";
import { useStickers } from "../lib/stickers";
import { attachmentTypeFor } from "../lib/upload";
import { EmojiPicker } from "./EmojiPicker";
import { AttachIcon, ChevronIcon, CloseIcon, SendIcon, SmileIcon } from "./Icons";
import { MessageBubble, OutgoingBubble, Quote } from "./MessageBubble";
import { MessageMenu } from "./MessageMenu";
import { StickerPicker } from "./StickerPicker";

const MAX_FILES = 10;
const MAX_TEXT = 4096;
/** Pages to go back looking for a quoted message before giving up. */
const MAX_PAGES_BACK = 10;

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

const hasTouch = () => window.matchMedia("(pointer: coarse)").matches;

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
}: {
  conversationId: string;
  getToken: () => Promise<string | null>;
  viewer: "agent" | "customer";
  peerName: string;
}) {
  const [list, setList] = useState<MessageList>(EMPTY_LIST);
  const { messages, olderCursor, loaded } = list;
  const outgoing = useOutbox(conversationId);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [panel, setPanel] = useState<"emojis" | "stickers" | null>(null);
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [away, setAway] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const visible = useVisible();

  const ablyRef = useRef<AblyRealtimeInstance | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  /** Where an emoji goes in the draft, also when the text box is not focused. */
  const caretRef = useRef(0);
  const placeCaret = useRef(false);

  const tokenRef = useRef(currentGetToken);
  tokenRef.current = currentGetToken;
  const getToken = useCallback(() => tokenRef.current(), []);

  const menuMessage = menu && messages.find((m) => m.id === menu.id);
  const stickers = useStickers(conversationId, getToken, panel === "stickers" || Boolean(menuMessage?.sticker));

  // ---- Scroll: stay on the newest message, unless the reader went up ----

  /** Distance from the bottom before the last render: 0 keeps the newest message in view. */
  const fromBottomRef = useRef(0);
  const firstIdRef = useRef<string | undefined>(undefined);
  const firstId = messages[0]?.id;

  const toBottom = useCallback((distance = 0) => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight - el.clientHeight - distance;
  }, []);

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
    async (before?: string) =>
      apiFetch<ListMessagesResponse>(
        `/conversations/${conversationId}/messages${before ? `?before=${before}` : ""}`,
        await getToken(),
      ),
    [conversationId, getToken],
  );
  const loadLatest = useCallback(async () => {
    const page = await fetchPage();
    setList((current) => withLatest(current, page));
  }, [fetchPage]);

  useEffect(() => {
    loadLatest().catch((err) =>
      setError(friendlyError(err, "No pudimos cargar la conversación. Recarga la página.")),
    );
  }, [loadLatest]);

  async function loadOlder() {
    if (!olderCursor) return;
    try {
      const page = await fetchPage(olderCursor);
      setList((current) => withOlder(current, page));
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  /** Goes to a quoted message, bringing older ones until it shows up. */
  async function goTo(messageId: string) {
    try {
      let found = messages.some((m) => m.id === messageId);
      let cursor = olderCursor;
      for (let i = 0; !found && cursor && i < MAX_PAGES_BACK; i++) {
        const page = await fetchPage(cursor);
        setList((current) => withOlder(current, page));
        found = page.messages.some((m) => m.id === messageId);
        cursor = page.nextCursor;
      }
      if (found) setTarget(messageId);
    } catch (err) {
      setError(friendlyError(err));
    }
  }
  useEffect(() => {
    if (!target) return;
    document.getElementById(`mensaje-${target}`)?.scrollIntoView({ block: "center" });
    const timer = setTimeout(() => setTarget(null), 1600);
    return () => clearTimeout(timer);
  }, [target]);

  // ---- Realtime ----

  useEffect(() => {
    let cancelled = false;
    const connect = async () => {
      const ably = await createAblyClient(getToken);
      if (cancelled) {
        ably.close();
        return;
      }
      ablyRef.current = ably;
      const channel = ably.channels.get(`conversation:${conversationId}`);

      channel.subscribe("message.new", (msg) => setList((current) => withMessage(current, msg.data as Message)));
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
    };
    // Without realtime the thread still works; messages show up on the next visit.
    connect().catch(() => {});

    return () => {
      cancelled = true;
      ablyRef.current?.close();
      ablyRef.current = null;
    };
  }, [conversationId, getToken, loadLatest]);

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
  const stored = new Set(messages.map((m) => m.clientId));
  const pending = outgoing.filter((m) => !stored.has(m.clientId));

  function send(content: Parameters<typeof sendMessage>[1]) {
    setError(null);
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

  const canSend = draft.trim() !== "" || files.length > 0;
  function sendDraft() {
    if (!canSend) return;
    send({ text: draft.trim() || undefined, files });
    setDraft("");
    setFiles([]);
    caretRef.current = 0;
  }

  function attach(picked: File[]) {
    const supported = picked.filter(attachmentTypeFor);
    const next = [...files, ...supported].slice(0, MAX_FILES);
    setFiles(next);
    setError(
      supported.length < picked.length
        ? "Solo se pueden enviar imágenes, videos y audios."
        : files.length + supported.length > MAX_FILES
          ? `Puedes enviar hasta ${MAX_FILES} archivos por mensaje.`
          : null,
    );
  }

  function insertEmoji(emoji: string) {
    const at = Math.min(caretRef.current, draft.length);
    const next = draft.slice(0, at) + emoji + draft.slice(at);
    if (next.length > MAX_TEXT) return;
    caretRef.current = at + emoji.length;
    setDraft(next);
    // On a phone, focusing the text would bring the keyboard up over the emojis.
    placeCaret.current = !hasTouch();
  }
  useLayoutEffect(() => {
    if (!placeCaret.current) return;
    placeCaret.current = false;
    textRef.current?.focus();
    textRef.current?.setSelectionRange(caretRef.current, caretRef.current);
  }, [draft]);

  async function react(message: Message, emoji: string | null) {
    const before = message.reactions;
    const show = (reactions?: MessageReactions) =>
      setList((current) => withChange(current, message.id, { reactions }));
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
      setError(friendlyError(err, "No pudimos guardar tu reacción. Inténtalo de nuevo."));
    }
  }

  const authorOf = (senderType: Message["senderType"]) => (senderType === viewer ? "Tú" : peerName);
  const rows = [
    ...messages.map((message) => ({ key: message.id, message, pending: null })),
    ...pending.map((item) => ({ key: item.clientId, message: null, pending: item })),
  ];

  return (
    <div className="hilo">
      <div className="hilo-mensajes" ref={scrollRef} onScroll={rememberScroll}>
        {olderCursor && (
          <button className="btn small anteriores" onClick={() => void loadOlder()}>
            Ver mensajes anteriores
          </button>
        )}
        {rows.length === 0 && !error && (
          <p className="hilo-vacio">{loaded ? "Escribe el primer mensaje de esta conversación." : "Cargando…"}</p>
        )}
        <ol aria-live="polite" ref={listRef}>
          {rows.map(({ key, message, pending: item }, i) => {
            const { createdAt } = message ?? item;
            const prev = rows[i - 1];
            const prevAt = prev && (prev.message ?? prev.pending).createdAt;
            const newDay = !prevAt || formatDay(prevAt) !== formatDay(createdAt);
            const sender = message?.senderType ?? viewer;
            const changes = Boolean(prev) && !newDay && (prev!.message?.senderType ?? viewer) !== sender;
            return (
              <Fragment key={key}>
                {newDay && <li className="dia">{formatDay(createdAt)}</li>}
                {message ? (
                  <MessageBubble
                    message={message}
                    mine={sender === viewer}
                    changes={changes}
                    highlighted={message.id === target}
                    authorOf={authorOf}
                    getToken={getToken}
                    onMenu={(anchor) => setMenu({ id: message.id, anchor })}
                    onQuote={(id) => void goTo(id)}
                  />
                ) : (
                  <OutgoingBubble message={item} changes={changes} authorOf={authorOf} />
                )}
              </Fragment>
            );
          })}
        </ol>
      </div>
      {away && (
        <button type="button" className="redondo bajar" aria-label="Ir al mensaje más reciente" onClick={() => toBottom()}>
          <ChevronIcon />
        </button>
      )}
      {menu && menuMessage && (
        <MessageMenu
          message={menuMessage}
          anchor={menu.anchor}
          mine={menuMessage.senderType === viewer}
          reaction={menuMessage.reactions?.[viewer]}
          favorite={stickers.data?.favorites.some((s) => s.id === menuMessage.sticker?.id)}
          onReact={(emoji) => void react(menuMessage, emoji)}
          onReply={() => {
            setReplyTo(menuMessage);
            textRef.current?.focus();
          }}
          onFavorite={(favorite) =>
            void stickers
              .setFavorite(menuMessage.sticker!, favorite)
              .catch((err) => setError(friendlyError(err, "No pudimos cambiar tus favoritos. Inténtalo de nuevo.")))
          }
          onClose={() => setMenu(null)}
        />
      )}

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {files.length > 0 && (
        <ul className="adjuntos" aria-label="Archivos por enviar">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <span>{f.name}</span>
              <button
                type="button"
                className="redondo"
                aria-label={`Quitar ${f.name}`}
                onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      {replyTo && (
        <div className="respondiendo">
          <div className="cita">
            <Quote author={authorOf(replyTo.senderType)} reply={{ preview: messagePreview(replyTo) }} />
          </div>
          <button type="button" className="redondo" aria-label="Cancelar respuesta" onClick={() => setReplyTo(null)}>
            <CloseIcon />
          </button>
        </div>
      )}
      <form
        className="redactar"
        onSubmit={(e) => {
          e.preventDefault();
          sendDraft();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setPanel(null);
        }}
      >
        <input
          ref={fileRef}
          hidden
          type="file"
          multiple
          accept="image/*,video/*,audio/*"
          onChange={(e) => {
            attach(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="redondo"
          aria-label="Emojis y stickers"
          aria-expanded={panel !== null}
          onClick={() => setPanel(panel ? null : "emojis")}
        >
          <SmileIcon />
        </button>
        <button
          type="button"
          className="redondo"
          aria-label="Adjuntar fotos, videos o audios"
          onClick={() => fileRef.current?.click()}
        >
          <AttachIcon />
        </button>
        <textarea
          ref={textRef}
          rows={1}
          maxLength={MAX_TEXT}
          aria-label="Mensaje"
          placeholder="Escribe un mensaje"
          value={draft}
          onChange={(e) => {
            caretRef.current = e.target.selectionEnd;
            setDraft(e.target.value);
          }}
          onSelect={(e) => (caretRef.current = e.currentTarget.selectionEnd)}
          // The keyboard takes the place of the panel.
          onFocus={() => {
            if (hasTouch()) setPanel(null);
          }}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter adds a line. Ignore the Enter that confirms an IME suggestion.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              sendDraft();
            }
          }}
        />
        <button className="redondo enviar" disabled={!canSend} aria-label="Enviar">
          <SendIcon />
        </button>
      </form>
      {panel && (
        <div className="expresiones">
          <div className="filtros" role="group" aria-label="Qué mostrar">
            <button type="button" aria-pressed={panel === "emojis"} onClick={() => setPanel("emojis")}>
              Emojis
            </button>
            <button type="button" aria-pressed={panel === "stickers"} onClick={() => setPanel("stickers")}>
              Stickers
            </button>
          </div>
          {panel === "emojis" ? (
            <EmojiPicker onPick={insertEmoji} />
          ) : (
            <StickerPicker stickers={stickers} onPick={(sticker) => send({ sticker })} />
          )}
        </div>
      )}
    </div>
  );
}
