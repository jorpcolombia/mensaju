"use client";

import {
  translatePreview,
  type LinkPreview,
  type Message,
  type MessageContact,
  type MessageLocation,
  type MessageReply,
  type Sticker,
} from "@messages/shared-types";
import { memo, type HTMLAttributes, type LiHTMLAttributes, type ReactNode } from "react";
import { friendlyError } from "../lib/errors";
import type { Text } from "../lib/i18n";
import { formatDateTime, formatTime } from "../lib/labels";
import { useLongPress } from "../lib/longPress";
import { dropMessage, retryMessage, type OutgoingMessage } from "../lib/outbox";
import { attachmentTypeFor } from "../lib/upload";
import { AttachmentView, FileCard } from "./AttachmentView";
import { AudioPlayer } from "./AudioPlayer";
import { ContactCard } from "./ContactCard";
import { InteractiveOptions, PollCard } from "./Interactive";
import { ViewOnceCard } from "./Ephemeral";
import { ChevronIcon, ClockIcon, ForwardIcon, MapPinIcon, StarIcon, Ticks, TimerIcon } from "./Icons";
import { mapUrl } from "../lib/maps";
import { RichText } from "./RichText";
import { useT } from "./I18n";

const STATUS_LABELS: Record<Message["status"], Text> = { sent: "Enviado", delivered: "Entregado", read: "Leído" };

/** `reply.preview` comes as it is stored, in Spanish. */
export function Quote({ author, reply }: { author: string; reply: Pick<MessageReply, "preview"> }) {
  const t = useT();
  return (
    <>
      <strong>{author}</strong>
      <span className="recorta">{translatePreview(reply.preview, t.language)}</span>
    </>
  );
}

/** The card of a link, as the server read it from the page. */
function LinkCard({ preview }: { preview: LinkPreview }) {
  return (
    <a className="vista-enlace" href={preview.url} target="_blank" rel="noopener noreferrer nofollow">
      {preview.thumbnail && <img src={preview.thumbnail} alt="" width={64} height={64} />}
      <span>
        {preview.title && <strong className="recorta">{preview.title}</strong>}
        {preview.description && <span className="descripcion">{preview.description}</span>}
        {preview.siteName && <small>{preview.siteName}</small>}
      </span>
    </a>
  );
}

function LocationCard({ location }: { location: MessageLocation }) {
  const t = useT();
  return (
    <a className="tarjeta-lugar" href={mapUrl(location)} target="_blank" rel="noopener noreferrer">
      <MapPinIcon />
      <span>
        <strong>{location.name ?? t("Ubicación")}</strong>
        {location.address && <span>{location.address}</span>}
        <small>{t("Abrir en el mapa")}</small>
      </span>
    </a>
  );
}

/** What both a stored message and one on its way out look like. */
function Bubble({
  mine,
  changes,
  text,
  sticker,
  forwarded,
  automated,
  quote,
  files,
  linkPreview,
  location,
  contact,
  extra,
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
  /** The account sent it on its own; only its team is told. */
  automated?: boolean;
  quote?: ReactNode;
  /** Photos and videos first, then the rest. */
  files: { visual: boolean; view: ReactNode }[];
  linkPreview?: LinkPreview;
  location?: MessageLocation;
  contact?: MessageContact;
  /** Goes under the text: buttons, a list or a poll. */
  extra?: ReactNode;
  footer: ReactNode;
  className?: string;
  children?: ReactNode;
} & Omit<LiHTMLAttributes<HTMLLIElement>, "className">) {
  const t = useT();
  const visual = files.filter((f) => f.visual).map((f) => f.view);
  const classes = ["burbuja", mine && "mia", changes && "cambia", sticker && (sticker.gif ? "con-gif" : "pegatina"), className];
  return (
    <li className={classes.filter(Boolean).join(" ")} {...rest}>
      <span className="visually-hidden">{mine ? t("Tú:") : t("Respuesta:")} </span>
      {forwarded && (
        <small className="reenviado">
          <ForwardIcon /> {t("Reenviado")}
        </small>
      )}
      {automated && mine && <small className="automatico">{t("Mensaje automático")}</small>}
      {quote}
      {sticker?.gif ? (
        <img
          className="gif"
          src={sticker.url}
          alt={t("GIF: {0}", sticker.label)}
          width={sticker.width ?? 240}
          height={sticker.height ?? 240}
        />
      ) : (
        sticker && <img className="sticker" src={sticker.url} alt={t("Sticker: {0}", sticker.label)} width={168} height={168} />
      )}
      {visual.length > 1 ? <div className="album">{visual}</div> : visual}
      {files.filter((f) => !f.visual).map((f) => f.view)}
      {location && <LocationCard location={location} />}
      {contact && <ContactCard contact={contact} />}
      {linkPreview && <LinkCard preview={linkPreview} />}
      {text && <RichText text={text} />}
      {extra}
      <div className="pie">{footer}</div>
      {children}
    </li>
  );
}

/**
 * A stored message. Memoized: a thread re-renders on every event, so its callbacks are stable and take
 * the message (or its id) instead of being made for each one.
 */
export const MessageBubble = memo(function MessageBubble({
  message: m,
  mine,
  starred = false,
  changes,
  highlighted,
  authorOf,
  getToken,
  onMenu,
  onQuote,
  onOpenMedia,
  viewer,
  peerName,
  onTap,
  onVote,
}: {
  message: Message;
  mine: boolean;
  viewer: Message["senderType"];
  peerName: string;
  /** Sends the customer's answer to a team's buttons or list. */
  onTap: (message: Message, optionId: string) => void;
  onVote: (message: Message, optionIds: string[]) => void;
  /** The reader starred it. */
  starred?: boolean;
  /** The one before is from the other side. */
  changes: boolean;
  highlighted: boolean;
  authorOf: (senderType: Message["senderType"]) => string;
  getToken: () => Promise<string | null>;
  onMenu: (messageId: string, anchor: HTMLElement) => void;
  onQuote: (messageId: string) => void;
  /** With the s3Key of the photo or video. */
  onOpenMedia: (s3Key: string) => void;
}) {
  const t = useT();
  const openMenu = (anchor: HTMLElement) => onMenu(m.id, anchor);
  const press: HTMLAttributes<HTMLElement> = useLongPress(openMenu);
  const reactions = [...new Set([m.reactions?.agent, m.reactions?.customer].filter((e) => e !== undefined))];
  const both = m.reactions?.agent && m.reactions.customer;

  if (m.deletedAt) {
    return (
      <li
        id={`mensaje-${m.id}`}
        className={["burbuja eliminada", mine && "mia", changes && "cambia"].filter(Boolean).join(" ")}
      >
        <p>{mine ? t("Eliminaste este mensaje") : t("Se eliminó este mensaje")}</p>
        <div className="pie">
          <time dateTime={m.createdAt}>{formatTime(t, m.createdAt)}</time>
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
      automated={m.automated}
      linkPreview={m.linkPreview}
      location={m.location}
      contact={m.contact}
      extra={
        m.viewOnce ? (
          <ViewOnceCard message={m} mine={mine} getToken={getToken} />
        ) : m.poll ? (
          <PollCard poll={m.poll} viewer={viewer} peerName={peerName} onVote={(optionIds) => onVote(m, optionIds)} />
        ) : (
          m.interactive && <InteractiveOptions interactive={m.interactive} onTap={mine ? undefined : (optionId) => onTap(m, optionId)} />
        )
      }
      quote={
        m.replyTo && (
          <button type="button" className="cita" onClick={() => onQuote(m.replyTo!.messageId)}>
            <span className="visually-hidden">{t("En respuesta a")} </span>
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
          {starred && (
            <span className="estrella" title={t("Destacado")}>
              <StarIcon />
              <span className="visually-hidden">{t("Destacado")}</span>
            </span>
          )}
          {m.expiresAt && (
            <span title={t("Desaparece el {0}", formatDateTime(t, m.expiresAt))}>
              <TimerIcon />
              <span className="visually-hidden">{t("Mensaje temporal")}</span>
            </span>
          )}
          {m.editedAt && <span>{t("Editado")}</span>}
          <time dateTime={m.createdAt}>{formatTime(t, m.createdAt)}</time>
          {mine && (
            <span className={m.status === "read" ? "leido" : undefined} title={t(STATUS_LABELS[m.status])}>
              <Ticks double={m.status !== "sent"} />
              <span className="visually-hidden">{t(STATUS_LABELS[m.status])}</span>
            </span>
          )}
        </>
      }
      {...press}
    >
      <button
        type="button"
        className="opciones-mensaje"
        aria-label={t("Opciones del mensaje")}
        onClick={(e) => openMenu(e.currentTarget.parentElement!)}
      >
        <ChevronIcon />
      </button>
      {reactions.length > 0 && (
        <button
          type="button"
          className="reacciones"
          aria-label={t("Reacciones: {0}", reactions.join(" "))}
          onClick={(e) => openMenu(e.currentTarget.parentElement!)}
        >
          {reactions.join("")}
          {both && <span>2</span>}
        </button>
      )}
    </Bubble>
  );
});

export function OutgoingBubble({
  message: m,
  changes,
  authorOf,
}: {
  message: OutgoingMessage;
  changes: boolean;
  authorOf: (senderType: Message["senderType"]) => string;
}) {
  const t = useT();
  return (
    <Bubble
      className={m.error ? "fallida" : ""}
      mine
      changes={changes}
      sticker={m.sticker}
      location={m.location}
      contact={m.contact}
      text={m.poll ? undefined : m.text}
      extra={
        m.viewOnce ? (
          <span className="ver-una-vez">
            <span className="uno" aria-hidden>
              1
            </span>
            {t("Para ver una vez")}
          </span>
        ) : m.poll ? (
          <PollCard
            poll={{ question: m.poll.question, multiple: m.poll.multiple ?? false, votes: {}, options: m.poll.options.map((text, i) => ({ id: String(i + 1), text })) }}
            viewer="agent"
            peerName=""
          />
        ) : (
          m.interactive && (
            <InteractiveOptions
              interactive={{ ...m.interactive, options: m.interactive.options.map((o, i) => ({ ...o, id: o.id ?? String(i + 1) })) }}
            />
          )
        )
      }
      quote={
        m.replyTo && (
          <div className="cita">
            <Quote author={authorOf(m.replyTo.senderType)} reply={m.replyTo} />
          </div>
        )
      }
      files={(m.viewOnce ? [] : m.files).map(({ file, url }) => {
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
            {friendlyError(t, m.error, t("No se pudo enviar."))}{" "}
            <button type="button" className="link-btn" onClick={() => retryMessage(m)}>
              {t("Reintentar")}
            </button>{" "}
            <button type="button" className="link-btn" onClick={() => dropMessage(m)}>
              {t("Eliminar")}
            </button>
          </span>
        ) : (
          <>
            {m.files.length > 0 && (
              <>
                <progress aria-label={t("Subiendo")} max={1} value={m.progress ?? 0} />
                <button type="button" className="link-btn" onClick={() => dropMessage(m)}>
                  {t("Cancelar")}
                </button>
              </>
            )}
            <time dateTime={m.createdAt}>{formatTime(t, m.createdAt)}</time>
            <span title={t("Enviando")}>
              <ClockIcon />
              <span className="visually-hidden">{t("Enviando")}</span>
            </span>
          </>
        )
      }
    />
  );
}
