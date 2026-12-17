"use client";

import {
  messagePreview,
  translatePreview,
  type ConversationMediaKind,
  type LinkVisit,
  type ListConversationMediaResponse,
  type ListLinkVisitsResponse,
  type ListStarredMessagesResponse,
  type Message,
} from "@messages/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import type { Text } from "../lib/i18n";
import { formatDateTime } from "../lib/labels";
import { FileCard } from "./AttachmentView";
import { CloseIcon, PlayIcon, StarIcon } from "./Icons";
import { useT } from "./I18n";

type Tab = ConversationMediaKind | "starred" | "origin";
const TABS: [Tab, Text][] = [
  ["media", "Multimedia"],
  ["documents", "Documentos"],
  ["links", "Enlaces"],
  ["starred", "Destacados"],
];
/** Only the account's team sees where the customer came from. */
const STAFF_TABS: [Tab, Text][] = [...TABS, ["origin", "Origen"]];

const UTM_LABELS: [keyof NonNullable<LinkVisit["utm"]>, string][] = [
  ["source", "utm_source"],
  ["medium", "utm_medium"],
  ["campaign", "utm_campaign"],
  ["term", "utm_term"],
  ["content", "utm_content"],
];

/** The first web address of a text, as the thread shows it. */
function linkIn(message: Message): string | undefined {
  if (message.linkPreview) return message.linkPreview.url;
  const found = message.text?.match(/(?:https?:\/\/|www\.)[^\s<>"]+/i)?.[0]?.replace(/[.,;:!?)\]}'»”*_~]+$/, "");
  return found && (/^http/i.test(found) ? found : `https://${found}`);
}

/**
 * What a conversation keeps: its photos and videos, documents, links and the reader's starred
 * messages. Choosing one goes to it in the thread.
 */
export function ConversationInfo({
  conversationId,
  getToken,
  authorOf,
  onGo,
  onClose,
  staff = false,
}: {
  /** The account's team, who also see where the customer came from. */
  staff?: boolean;
  conversationId: string;
  getToken: () => Promise<string | null>;
  authorOf: (senderType: Message["senderType"]) => string;
  onGo: (messageId: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>("media");
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [visits, setVisits] = useState<LinkVisit[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current!.showModal();
  }, []);

  const load = useCallback(
    async (which: Tab, before?: string) => {
      const token = await getToken();
      if (which === "origin") {
        const query = new URLSearchParams({ conversationId, ...(before ? { before } : {}) });
        const page = await apiFetch<ListLinkVisitsResponse>(`/link-visits?${query}`, token);
        return { messages: [] as Message[], visits: page.visits, nextCursor: page.nextCursor };
      }
      if (which === "starred") {
        const { messages } = await apiFetch<ListStarredMessagesResponse>(
          `/conversations/${conversationId}/starred`,
          token,
        );
        return { messages, nextCursor: undefined };
      }
      const query = new URLSearchParams({ kind: which, ...(before ? { before } : {}) });
      return apiFetch<ListConversationMediaResponse>(`/conversations/${conversationId}/media?${query}`, token);
    },
    [conversationId, getToken],
  );

  useEffect(() => {
    let current = true;
    setMessages(null);
    setError(null);
    load(tab)
      .then((page) => {
        if (!current) return;
        setMessages(page.messages);
        setVisits("visits" in page ? page.visits : []);
        setCursor(page.nextCursor);
      })
      .catch((err) => current && setError(friendlyError(t, err)));
    return () => {
      current = false;
    };
  }, [tab, load, t]);

  async function more() {
    try {
      const page = await load(tab, cursor);
      setMessages((list) => [...(list ?? []), ...page.messages]);
      if ("visits" in page) setVisits((list) => [...list, ...page.visits]);
      setCursor(page.nextCursor);
    } catch (err) {
      setError(friendlyError(t, err));
    }
  }

  function go(messageId: string) {
    ref.current!.close();
    onGo(messageId);
  }

  const empty: Record<Tab, Text> = {
    media: "No hay fotos ni videos en esta conversación.",
    documents: "No hay documentos en esta conversación.",
    links: "No hay enlaces en esta conversación.",
    starred: "Destaca un mensaje desde su menú para encontrarlo aquí.",
    origin: "No llegó por el enlace de la cuenta, o llegó antes de que se guardara.",
  };
  const isEmpty = tab === "origin" ? visits.length === 0 : messages?.length === 0;

  return (
    <dialog ref={ref} className="dialogo info-chat" aria-labelledby="info-titulo" onClose={onClose}>
      <header>
        <h2 id="info-titulo">{t("Info del chat")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <div className="filtros" role="tablist" aria-label={t("Qué mostrar")}>
        {(staff ? STAFF_TABS : TABS).map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}>
            {t(label)}
          </button>
        ))}
      </div>
      <div className="dialogo-cuerpo" role="tabpanel">
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {!messages && !error && <p className="muted">{t("Cargando…")}</p>}
        {messages && isEmpty && <p className="muted">{t(empty[tab])}</p>}
        {tab === "origin" && messages && visits.length > 0 && (
          <ul className="lista-info">
            {visits.map((v) => (
              <li key={v.id} className="llegada">
                <small className="muted">{formatDateTime(t, v.createdAt)}</small>
                {v.link && (
                  <span className="recorta">
                    {t("Enlace")}: <code>/m/{v.link}</code>
                  </span>
                )}
                {v.utm && (
                  <dl className="utm">
                    {UTM_LABELS.filter(([field]) => v.utm![field]).map(([field, param]) => (
                      <div key={field}>
                        <dt>{param}</dt>
                        <dd>{v.utm![field]}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {v.text && (
                  <span>
                    {t("Mensaje prellenado")}: <q>{v.text}</q>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {tab === "media" && messages && (
          <ul className="galeria">
            {messages.flatMap((m) =>
              m.attachments
                .filter((a) => a.type === "image" || a.type === "video")
                .map((a) => (
                  <li key={a.s3Key}>
                    <button type="button" aria-label={t("Ir al mensaje")} onClick={() => go(m.id)}>
                      {a.type === "image" ? (
                        <img src={a.url} alt="" loading="lazy" />
                      ) : (
                        <>
                          <video src={a.url ? `${a.url}#t=0.1` : undefined} preload="metadata" muted playsInline />
                          <PlayIcon />
                        </>
                      )}
                    </button>
                  </li>
                )),
            )}
          </ul>
        )}
        {tab === "documents" && messages && (
          <ul className="lista-info">
            {messages.flatMap((m) =>
              m.attachments
                .filter((a) => a.type === "document")
                .map((a) => (
                  <li key={a.s3Key}>
                    <button type="button" className="documento" onClick={() => go(m.id)}>
                      <FileCard name={a.fileName ?? t("Documento")} size={a.sizeBytes} />
                    </button>
                    <small className="muted">{formatDateTime(t, m.createdAt)}</small>
                  </li>
                )),
            )}
          </ul>
        )}
        {tab === "links" && messages && (
          <ul className="lista-info">
            {messages.map((m) => {
              const url = linkIn(m);
              return (
                <li key={m.id}>
                  {url && (
                    <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="recorta">
                      {m.linkPreview?.title ?? url}
                    </a>
                  )}
                  <button type="button" className="link-btn" onClick={() => go(m.id)}>
                    {t("Ver en el chat")}
                  </button>
                  <small className="muted">{formatDateTime(t, m.createdAt)}</small>
                </li>
              );
            })}
          </ul>
        )}
        {tab === "starred" && messages && (
          <ul className="lista-info">
            {messages.map((m) => (
              <li key={m.id}>
                <button type="button" className="destacado" onClick={() => go(m.id)}>
                  <StarIcon />
                  <span>
                    <strong>{authorOf(m.senderType)}</strong>
                    <span className="recorta">{translatePreview(messagePreview(m), t.language)}</span>
                  </span>
                </button>
                <small className="muted">{formatDateTime(t, m.createdAt)}</small>
              </li>
            ))}
          </ul>
        )}
        {cursor && (
          <button type="button" className="btn small" onClick={() => void more()}>
            {t("Ver más")}
          </button>
        )}
      </div>
    </dialog>
  );
}
