"use client";

import type { Message } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { useAttachmentUrl, type AttachmentSource } from "../lib/attachmentUrl";
import { formatDateTime } from "../lib/labels";
import { BackIcon, CloseIcon, DownloadIcon } from "./Icons";

function Medium({ source, caption }: { source: AttachmentSource; caption: string }) {
  const { url, failed, retry, onError } = useAttachmentUrl(source);
  if (failed) {
    return (
      <p>
        No pudimos cargar el archivo.{" "}
        <button type="button" className="btn small on-dark" onClick={retry}>
          Reintentar
        </button>
      </p>
    );
  }
  return (
    <>
      {source.attachment.type === "video" ? (
        <video src={url} controls autoPlay playsInline onError={onError} />
      ) : (
        <img src={url} alt={caption || "Imagen adjunta"} onError={onError} />
      )}
      <a className="redondo bajar-archivo" href={url} target="_blank" rel="noopener noreferrer" download aria-label="Descargar">
        <DownloadIcon />
      </a>
    </>
  );
}

/** Photos and videos of the thread, one at a time on the whole screen. */
export function MediaViewer({
  messages,
  start,
  authorOf,
  getToken,
  onClose,
}: {
  messages: Message[];
  /** The s3Key of the one to open first. */
  start: string;
  authorOf: (senderType: Message["senderType"]) => string;
  getToken: () => Promise<string | null>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState(start);
  const [swipeFrom, setSwipeFrom] = useState<number | null>(null);
  const media = messages.flatMap((message) =>
    message.attachments
      .filter((a) => a.type === "image" || a.type === "video")
      .map((attachment) => ({ message, attachment })),
  );
  const index = media.findIndex(({ attachment }) => attachment.s3Key === current);
  const shown = media[index];

  useEffect(() => {
    ref.current!.showModal();
  }, []);
  // Its sender deleted it while it was open.
  useEffect(() => {
    if (!shown) onClose();
  }, [shown, onClose]);
  if (!shown) return null;

  const go = (step: number) => {
    const next = media[index + step];
    if (next) setCurrent(next.attachment.s3Key);
  };
  const { message, attachment } = shown;

  return (
    <dialog
      ref={ref}
      className="visor"
      aria-label="Fotos y videos"
      onClose={onClose}
      onKeyDown={(e) => {
        // In a video the arrows move through it.
        if ((e.target as HTMLElement).tagName === "VIDEO") return;
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
    >
      <header>
        <button type="button" className="redondo" aria-label="Cerrar" onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
        <div>
          <strong>{authorOf(message.senderType)}</strong>
          <small>{formatDateTime(message.createdAt)}</small>
        </div>
      </header>
      <div
        className="visor-medio"
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current!.close();
        }}
        onPointerDown={(e) => setSwipeFrom(e.pointerType === "mouse" ? null : e.clientX)}
        onPointerUp={(e) => {
          const moved = swipeFrom === null ? 0 : e.clientX - swipeFrom;
          if (Math.abs(moved) > 60) go(moved > 0 ? -1 : 1);
          setSwipeFrom(null);
        }}
      >
        <Medium
          key={attachment.s3Key}
          source={{ attachment, conversationId: message.conversationId, getToken }}
          caption={message.text ?? ""}
        />
      </div>
      {index > 0 && (
        <button type="button" className="redondo anterior" aria-label="Anterior" onClick={() => go(-1)}>
          <BackIcon />
        </button>
      )}
      {index < media.length - 1 && (
        <button type="button" className="redondo siguiente" aria-label="Siguiente" onClick={() => go(1)}>
          <BackIcon />
        </button>
      )}
      {message.text && <p className="visor-texto">{message.text}</p>}
    </dialog>
  );
}
