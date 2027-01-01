"use client";

import type { T, Text } from "../lib/i18n";
import type { Attachment } from "@messages/shared-types";
import { useState, type MouseEvent } from "react";
import { hasExpired, useAttachmentUrl, type AttachmentSource } from "../lib/attachmentUrl";
import { AudioPlayer } from "./AudioPlayer";
import { DownloadIcon, FileIcon, PlayIcon } from "./Icons";
import { useT } from "./I18n";

const LABELS: Record<Attachment["type"], Text> = {
  image: "Imagen",
  video: "Video",
  audio: "Audio",
  document: "Documento",
};
const MAX_HEIGHT = 340;
/** A transcript longer than this starts folded. */
const FOLDED_CHARACTERS = 280;

/** Space the picture will take, so the thread does not jump when it loads. */
function boxFor({ width, height }: Attachment) {
  if (!width || !height) return undefined;
  return { width: Math.round(width * Math.min(1, MAX_HEIGHT / height)), aspectRatio: `${width} / ${height}` };
}

export function formatSize(t: T, bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString(t.locale, { maximumFractionDigits: 1 })} MB`;
}

/** A document's name, kind and size, whether it was sent or is about to be. */
export function FileCard({ name, size }: { name: string; size: number }) {
  const t = useT();
  return (
    <>
      <FileIcon />
      <span>
        <strong className="recorta">{name}</strong>
        <small>
          {name.split(".").pop()!.toUpperCase()} · {formatSize(t, size)}
        </small>
      </span>
    </>
  );
}

/** What is said in a voice note, as the server wrote it out. */
function Transcript({ text }: { text: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const long = text.length > FOLDED_CHARACTERS;
  return (
    <p className="transcripcion">
      <span className="visually-hidden">{t("Transcripción:")} </span>
      {long && !open ? `${text.slice(0, FOLDED_CHARACTERS).trimEnd()}…` : text}
      {long && (
        <>
          {" "}
          <button type="button" className="link-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? t("Leer menos") : t("Leer todo")}
          </button>
        </>
      )}
    </p>
  );
}

export function AttachmentView({ onOpen, ...source }: AttachmentSource & { onOpen: () => void }) {
  const t = useT();
  const { attachment } = source;
  const { type } = attachment;
  const { url, failed, retry, renew, onError } = useAttachmentUrl(source);

  function download(e: MouseEvent) {
    if (!url || !hasExpired(url)) return;
    e.preventDefault();
    void renew().then((fresh) => fresh && window.location.assign(fresh));
  }

  if (failed) {
    return (
      <p className="muted">
        {t.rich(
          "{0} no disponible. {1}",
          LABELS[type],
          <button type="button" className="link-btn" onClick={retry}>
            {t("Reintentar")}
          </button>,
        )}
      </p>
    );
  }
  if (type === "document") {
    const name = attachment.fileName ?? t("Documento");
    return (
      // The storage answers with the file's name and as a download, so this page stays open.
      <a className="documento" href={url} download={name} onClick={download}>
        <FileCard name={name} size={attachment.sizeBytes} />
        <DownloadIcon />
      </a>
    );
  }
  if (type === "audio") {
    return (
      <>
        <AudioPlayer
          url={url}
          durationMs={attachment.durationMs}
          waveform={attachment.waveform}
          onError={onError}
          hasExpired={hasExpired}
          renew={renew}
        />
        {attachment.transcript && <Transcript text={attachment.transcript} />}
      </>
    );
  }
  return (
    <button type="button" className="medio" style={boxFor(attachment)} onClick={onOpen}>
      {type === "video" ? (
        <>
          {/* Safari only shows the first frame when asked for a moment. */}
          <video
            src={url && !url.startsWith("blob:") ? `${url}#t=0.1` : url}
            preload="metadata"
            muted
            playsInline
            onError={onError}
          />
          <span className="reproducir">
            <PlayIcon />
          </span>
          <span className="visually-hidden">{t("Ver el video")}</span>
        </>
      ) : (
        <img src={url} alt={t("Imagen adjunta, ábrela para verla completa")} onError={onError} />
      )}
    </button>
  );
}
