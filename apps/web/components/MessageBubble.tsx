"use client";

import type { Message, MessageReply, Sticker } from "@messages/shared-types";
import { useRef, type ReactNode } from "react";
import { formatTime } from "../lib/labels";
import { dropMessage, retryMessage, type OutgoingMessage } from "../lib/outbox";
import { AttachmentView } from "./AttachmentView";
import { ChevronIcon, ClockIcon, Ticks } from "./Icons";

const STATUS_LABELS: Record<Message["status"], string> = { sent: "Enviado", delivered: "Entregado", read: "Leído" };
const LONG_PRESS_MS = 450;

export function Quote({ author, reply }: { author: string; reply: Pick<MessageReply, "preview"> }) {
  return (
    <>
      <strong>{author}</strong>
      <span className="recorta">{reply.preview}</span>
    </>
  );
}

/** What both a stored message and one on its way out look like. */
function Bubble({
  mine,
  changes,
  text,
  sticker,
  quote,
  files,
  footer,
  className = "",
  children,
  ...rest
}: {
  mine: boolean;
  changes: boolean;
  text?: string;
  sticker?: Sticker;
  quote?: ReactNode;
  files: ReactNode;
  footer: ReactNode;
  className?: string;
  children?: ReactNode;
} & Omit<React.LiHTMLAttributes<HTMLLIElement>, "className">) {
  const classes = ["burbuja", mine && "mia", changes && "cambia", sticker && "pegatina", className];
  return (
    <li className={classes.filter(Boolean).join(" ")} {...rest}>
      <span className="visually-hidden">{mine ? "Tú: " : "Respuesta: "}</span>
      {quote}
      {sticker && <img className="sticker" src={sticker.url} alt={`Sticker: ${sticker.label}`} width={168} height={168} />}
      {files}
      {text && <p>{text}</p>}
      <div className="pie">{footer}</div>
      {children}
    </li>
  );
}

export function MessageBubble({
  message: m,
  mine,
  changes,
  highlighted,
  authorOf,
  getToken,
  onMenu,
  onQuote,
}: {
  message: Message;
  mine: boolean;
  /** The one before is from the other side. */
  changes: boolean;
  highlighted: boolean;
  authorOf: (senderType: Message["senderType"]) => string;
  getToken: () => Promise<string | null>;
  onMenu: (anchor: HTMLElement) => void;
  onQuote: (messageId: string) => void;
}) {
  const press = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touching = useRef(false);
  const reactions = [...new Set([m.reactions?.agent, m.reactions?.customer].filter((e) => e !== undefined))];
  const both = m.reactions?.agent && m.reactions.customer;

  return (
    <Bubble
      id={`mensaje-${m.id}`}
      className={[reactions.length && "con-reaccion", highlighted && "destacada"].filter(Boolean).join(" ")}
      mine={mine}
      changes={changes}
      text={m.text}
      sticker={m.sticker}
      quote={
        m.replyTo && (
          <button type="button" className="cita" onClick={() => onQuote(m.replyTo!.messageId)}>
            <span className="visually-hidden">En respuesta a </span>
            <Quote author={authorOf(m.replyTo.senderType)} reply={m.replyTo} />
          </button>
        )
      }
      files={m.attachments.map((a) => (
        <AttachmentView key={a.s3Key} attachment={a} conversationId={m.conversationId} getToken={getToken} />
      ))}
      footer={
        <>
          <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
          {mine && (
            <span className={m.status === "read" ? "leido" : undefined} title={STATUS_LABELS[m.status]}>
              <Ticks double={m.status !== "sent"} />
              <span className="visually-hidden">{STATUS_LABELS[m.status]}</span>
            </span>
          )}
        </>
      }
      // With a finger the options open by holding the message, as there is no pointer to hover it.
      onPointerDown={(e) => {
        touching.current = e.pointerType !== "mouse";
        clearTimeout(press.current);
        const bubble = e.currentTarget;
        if (touching.current) press.current = setTimeout(() => onMenu(bubble), LONG_PRESS_MS);
      }}
      onPointerUp={() => clearTimeout(press.current)}
      onPointerCancel={() => clearTimeout(press.current)}
      onPointerLeave={() => clearTimeout(press.current)}
      onContextMenu={(e) => {
        if (touching.current) e.preventDefault();
      }}
    >
      <button
        type="button"
        className="opciones-mensaje"
        aria-label="Opciones del mensaje"
        onClick={(e) => onMenu(e.currentTarget.parentElement!)}
      >
        <ChevronIcon />
      </button>
      {reactions.length > 0 && (
        <button
          type="button"
          className="reacciones"
          aria-label={`Reacciones: ${reactions.join(" ")}`}
          onClick={(e) => onMenu(e.currentTarget.parentElement!)}
        >
          {reactions.join("")}
          {both && <span>2</span>}
        </button>
      )}
    </Bubble>
  );
}

export function OutgoingBubble({
  message: m,
  changes,
  authorOf,
}: {
  message: OutgoingMessage;
  changes: boolean;
  authorOf: (senderType: Message["senderType"]) => string;
}) {
  return (
    <Bubble
      className={m.error ? "fallida" : ""}
      mine
      changes={changes}
      text={m.text}
      sticker={m.sticker}
      quote={
        m.replyTo && (
          <div className="cita">
            <Quote author={authorOf(m.replyTo.senderType)} reply={m.replyTo} />
          </div>
        )
      }
      files={m.files.map(({ file, url }) =>
        file.type.startsWith("image/") ? (
          <img key={url} src={url} alt={file.name} />
        ) : file.type.startsWith("video/") ? (
          <video key={url} src={url} controls preload="metadata" />
        ) : (
          <audio key={url} src={url} controls />
        ),
      )}
      footer={
        m.error ? (
          <span role="alert">
            {m.error}{" "}
            <button type="button" className="link-btn" onClick={() => retryMessage(m)}>
              Reintentar
            </button>{" "}
            <button type="button" className="link-btn" onClick={() => dropMessage(m)}>
              Eliminar
            </button>
          </span>
        ) : (
          <>
            <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
            <span title="Enviando">
              <ClockIcon />
              <span className="visually-hidden">Enviando</span>
            </span>
          </>
        )
      }
    />
  );
}
