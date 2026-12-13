"use client";

import type { Attachment, ListMessagesResponse, Message } from "@messages/shared-types";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { createAblyClient, type AblyRealtimeInstance } from "../lib/ably";
import { friendlyError } from "../lib/errors";
import { formatDay, formatTime } from "../lib/labels";
import { uploadAttachment } from "../lib/upload";
import { AttachIcon, CloseIcon, SendIcon, Ticks } from "./Icons";

const ATTACHMENT_LABELS: Record<Attachment["type"], string> = { image: "Imagen", video: "Video", audio: "Audio" };
const STATUS_LABELS: Record<Message["status"], string> = { sent: "Enviado", delivered: "Entregado", read: "Leído" };

function AttachmentView({ attachment }: { attachment: Attachment }) {
  const label = ATTACHMENT_LABELS[attachment.type];
  if (!attachment.url) return <p className="muted">{label}</p>;
  if (attachment.type === "image") {
    return (
      <a href={attachment.url} target="_blank" rel="noopener noreferrer">
        <img src={attachment.url} alt="Imagen adjunta, ábrela para verla completa" />
      </a>
    );
  }
  if (attachment.type === "video") return <video src={attachment.url} controls />;
  return <audio src={attachment.url} controls />;
}

/**
 * One conversation thread, shared by the org console (agent session) and the
 * customer app (customer JWT). `getToken` supplies whichever credential applies and
 * `viewer` decides which side's messages show delivery status.
 */
export function Thread({
  conversationId,
  getToken,
  viewer,
}: {
  conversationId: string;
  getToken: () => Promise<string | null>;
  viewer: "agent" | "customer";
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [olderCursor, setOlderCursor] = useState<string | undefined>();
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const ablyRef = useRef<AblyRealtimeInstance | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  /** Distance from the bottom before the last render: 0 keeps the newest message in view. */
  const fromBottomRef = useRef(0);

  // Stick to the newest message, and hold the position when older ones are prepended.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight - el.clientHeight - fromBottomRef.current;
  }, [messages]);

  function rememberScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.clientHeight - el.scrollTop;
    fromBottomRef.current = distance < 60 ? 0 : distance;
  }

  const markRead = useCallback(async () => {
    try {
      await apiFetch(`/conversations/${conversationId}/read`, await getToken(), { method: "POST" });
    } catch {
      // Best effort (e.g. offline): the next message or visit marks them again.
    }
  }, [conversationId, getToken]);

  const reloadLatest = useCallback(async () => {
    const token = await getToken();
    const page = await apiFetch<ListMessagesResponse>(
      `/conversations/${conversationId}/messages`,
      token,
    );
    setMessages(page.messages);
    setOlderCursor(page.nextCursor);
  }, [conversationId, getToken]);

  useEffect(() => {
    void (async () => {
      try {
        await reloadLatest();
        await markRead();
      } catch (err) {
        setError(friendlyError(err, "No pudimos cargar la conversación. Recarga la página."));
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  async function loadOlder() {
    if (!olderCursor) return;
    try {
      const token = await getToken();
      const page = await apiFetch<ListMessagesResponse>(
        `/conversations/${conversationId}/messages?before=${olderCursor}`,
        token,
      );
      setMessages((prev) => [...page.messages, ...prev]);
      setOlderCursor(page.nextCursor);
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  useEffect(() => {
    let cancelled = false;
    void createAblyClient(getToken).then((ably) => {
      if (cancelled) {
        ably.close();
        return;
      }
      ablyRef.current = ably;
      const channel = ably.channels.get(`conversation:${conversationId}`);

      channel.subscribe("message.new", (msg) => {
        const incoming = msg.data as Message;
        setMessages((prev) =>
          prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
        );
        if (incoming.senderType !== viewer) {
          // The thread is open, so the message counts as delivered and read.
          void markRead();
        }
        // Realtime payloads carry no download URLs; refetch to get them.
        if (incoming.attachments.length) void reloadLatest();
      });
      channel.subscribe("message.status", (msg) => {
        const updated = msg.data as Message;
        setMessages((prev) =>
          prev.map((m) => (m.id === updated.id ? { ...updated, attachments: m.attachments } : m)),
        );
      });
      channel.subscribe("messages.read", (msg) => {
        const { messageIds, readAt } = msg.data as { messageIds: string[]; readAt: string };
        setMessages((prev) =>
          prev.map((m) => (messageIds.includes(m.id) ? { ...m, status: "read", readAt } : m)),
        );
      });
    });

    return () => {
      cancelled = true;
      ablyRef.current?.close();
      ablyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  async function sendMessage() {
    if (sending || (!draft.trim() && files.length === 0)) return;
    setSending(true);
    setError(null);
    try {
      const token = await getToken();
      const attachments = await Promise.all(
        files.map((f) => uploadAttachment(f, conversationId, token)),
      );
      await apiFetch("/messages", token, {
        method: "POST",
        body: JSON.stringify({
          conversationId,
          text: draft.trim() || undefined,
          attachments: attachments.length ? attachments : undefined,
        }),
      });
      // Drop only what was sent: the reader may have kept typing or attached more meanwhile.
      setDraft((current) => (current.startsWith(draft) ? current.slice(draft.length) : current));
      setFiles((current) => current.filter((f) => !files.includes(f)));
      fromBottomRef.current = 0;
      await reloadLatest();
    } catch (err) {
      setError(friendlyError(err, "No pudimos enviar el mensaje. Inténtalo de nuevo."));
    } finally {
      setSending(false);
    }
  }

  const canSend = !sending && (draft.trim() !== "" || files.length > 0);

  return (
    <div className="hilo">
      <div className="hilo-mensajes" ref={scrollRef} onScroll={rememberScroll}>
        {olderCursor && (
          <button className="btn small anteriores" onClick={() => void loadOlder()}>
            Ver mensajes anteriores
          </button>
        )}
        {messages.length === 0 && !error && (
          <p className="hilo-vacio">{loaded ? "Escribe el primer mensaje de esta conversación." : "Cargando…"}</p>
        )}
        <ol aria-live="polite">
          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const newDay = !prev || formatDay(prev.createdAt) !== formatDay(m.createdAt);
            const mine = m.senderType === viewer;
            const changes = prev && prev.senderType !== m.senderType && !newDay;
            return (
              <Fragment key={m.id}>
                {newDay && <li className="dia">{formatDay(m.createdAt)}</li>}
                <li className={`burbuja${mine ? " mia" : ""}${changes ? " cambia" : ""}`}>
                  <span className="visually-hidden">{mine ? "Tú: " : "Respuesta: "}</span>
                  {m.attachments.map((a) => (
                    <AttachmentView key={a.s3Key} attachment={a} />
                  ))}
                  {m.text && <p>{m.text}</p>}
                  <div className="pie">
                    <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
                    {mine && (
                      <span className={m.status === "read" ? "leido" : undefined} title={STATUS_LABELS[m.status]}>
                        <Ticks double={m.status !== "sent"} />
                        <span className="visually-hidden">{STATUS_LABELS[m.status]}</span>
                      </span>
                    )}
                  </div>
                </li>
              </Fragment>
            );
          })}
        </ol>
      </div>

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
      <form
        className="redactar"
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
      >
        <input
          ref={fileRef}
          hidden
          type="file"
          multiple
          accept="image/*,video/*,audio/*"
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            setFiles((prev) => [...prev, ...picked]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="redondo"
          aria-label="Adjuntar fotos, videos o audios"
          onClick={() => fileRef.current?.click()}
        >
          <AttachIcon />
        </button>
        <textarea
          rows={1}
          aria-label="Mensaje"
          placeholder="Escribe un mensaje"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter adds a line. Ignore the Enter that confirms an IME suggestion.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void sendMessage();
            }
          }}
        />
        <button className="redondo enviar" disabled={!canSend} aria-label={sending ? "Enviando" : "Enviar"}>
          <SendIcon />
        </button>
      </form>
    </div>
  );
}
