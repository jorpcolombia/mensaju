"use client";

import type { Message, MessageReply, Sticker } from "@messages/shared-types";
import type { HTMLAttributes, LiHTMLAttributes, ReactNode } from "react";
import { formatTime } from "../lib/labels";
import { useLongPress } from "../lib/longPress";
import { dropMessage, retryMessage, type OutgoingMessage } from "../lib/outbox";
import { attachmentTypeFor } from "../lib/upload";
import { AttachmentView, FileCard } from "./AttachmentView";
import { AudioPlayer } from "./AudioPlayer";
import { ChevronIcon, ClockIcon, ForwardIcon, Ticks } from "./Icons";
import { RichText } from "./RichText";

const STATUS_LABELS: Record<Message["status"], string> = { sent: "Enviado", delivered: "Entregado", read: "Leído" };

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
  forwarded,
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
  forwarded?: boolean;
  quote?: ReactNode;
  /** Photos and videos first, then the rest. */
  files: { visual: boolean; view: ReactNode }[];
  footer: ReactNode;
  className?: string;
  children?: ReactNode;
} & Omit<LiHTMLAttributes<HTMLLIElement>, "className">) {
  const visual = files.filter((f) => f.visual).map((f) => f.view);
  const classes = ["burbuja", mine && "mia", changes && "cambia", sticker && "pegatina", className];
  return (
    <li className={classes.filter(Boolean).join(" ")} {...rest}>
      <span className="visually-hidden">{mine ? "Tú: " : "Respuesta: "}</span>
      {forwarded && (
        <small className="reenviado">
          <ForwardIcon /> Reenviado
        </small>
      )}
      {quote}
      {sticker && <img className="sticker" src={sticker.url} alt={`Sticker: ${sticker.label}`} width={168} height={168} />}
      {visual.length > 1 ? <div className="album">{visual}</div> : visual}
      {files.filter((f) => !f.visual).map((f) => f.view)}
      {text && <RichText text={text} />}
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
  onOpenMedia,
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
  /** With the s3Key of the photo or video. */
  onOpenMedia: (s3Key: string) => void;
}) {
  const press: HTMLAttributes<HTMLElement> = useLongPress(onMenu);
  const reactions = [...new Set([m.reactions?.agent, m.reactions?.customer].filter((e) => e !== undefined))];
  const both = m.reactions?.agent && m.reactions.customer;

  if (m.deletedAt) {
    return (
      <li
        id={`mensaje-${m.id}`}
        className={["burbuja eliminada", mine && "mia", changes && "cambia"].filter(Boolean).join(" ")}
      >
        <p>{mine ? "Eliminaste este mensaje" : "Se eliminó este mensaje"}</p>
        <div className="pie">
          <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
        </div>
      </li>
    );
  }
  return (
    <Bubble
      id={`mensaje-${m.id}`}
      className={[reactions.length && "con-reaccion", highlighted && "destacada"].filter(Boolean).join(" ")}
      mine={mine}
      changes={changes}
      text={m.text}
      sticker={m.sticker}
      forwarded={m.forwarded}
      quote={
        m.replyTo && (
          <button type="button" className="cita" onClick={() => onQuote(m.replyTo!.messageId)}>
            <span className="visually-hidden">En respuesta a </span>
            <Quote author={authorOf(m.replyTo.senderType)} reply={m.replyTo} />
          </button>
        )
      }
      files={m.attachments.map((a) => ({
        visual: a.type === "image" || a.type === "video",
        view: (
          <AttachmentView
            key={a.s3Key}
            attachment={a}
            conversationId={m.conversationId}
            getToken={getToken}
            onOpen={() => onOpenMedia(a.s3Key)}
          />
        ),
      }))}
      footer={
        <>
          {m.editedAt && <span>Editado</span>}
          <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
          {mine && (
            <span className={m.status === "read" ? "leido" : undefined} title={STATUS_LABELS[m.status]}>
              <Ticks double={m.status !== "sent"} />
              <span className="visually-hidden">{STATUS_LABELS[m.status]}</span>
            </span>
          )}
        </>
      }
      {...press}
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
      files={m.files.map(({ file, url }) => {
        const type = attachmentTypeFor(file);
        return {
          visual: type === "image" || type === "video",
          view:
            type === "image" ? (
              <img key={url} src={url} alt={file.name} />
            ) : type === "video" ? (
              <video key={url} src={url} controls playsInline preload="metadata" />
            ) : type === "audio" ? (
              <AudioPlayer key={url} url={url} durationMs={m.voice?.durationMs} waveform={m.voice?.waveform} />
            ) : (
              <span key={url} className="documento">
                <FileCard name={file.name} size={file.size} />
              </span>
            ),
        };
      })}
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
            {m.files.length > 0 && (
              <>
                <progress aria-label="Subiendo" max={1} value={m.progress ?? 0} />
                <button type="button" className="link-btn" onClick={() => dropMessage(m)}>
                  Cancelar
                </button>
              </>
            )}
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
