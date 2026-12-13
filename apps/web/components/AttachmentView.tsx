"use client";

import type { Attachment, AttachmentUrlResponse } from "@messages/shared-types";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { apiFetch } from "../lib/api";
import { localAttachmentUrl } from "../lib/outbox";

const LABELS: Record<Attachment["type"], string> = { image: "Imagen", video: "Video", audio: "Audio" };
const MAX_HEIGHT = 340;

/** Download links are temporary and say in their query when they end. */
function hasExpired(url: string): boolean {
  if (url.startsWith("blob:")) return false;
  const params = new URL(url, window.location.href).searchParams;
  const signed = params.get("X-Amz-Date")?.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/);
  if (!signed) return false;
  const [, y, mo, d, h, mi, s] = signed.map(Number);
  return Date.UTC(y!, mo! - 1, d, h, mi, s) + Number(params.get("X-Amz-Expires")) * 1000 < Date.now();
}

/** Space the picture will take, so the thread does not jump when it loads. */
function boxFor({ width, height }: Attachment) {
  if (!width || !height) return undefined;
  return { width: Math.round(width * Math.min(1, MAX_HEIGHT / height)), aspectRatio: `${width} / ${height}` };
}

export function AttachmentView({
  attachment,
  conversationId,
  getToken,
}: {
  attachment: Attachment;
  conversationId: string;
  getToken: () => Promise<string | null>;
}) {
  const { type, s3Key } = attachment;
  const [renewed, setRenewed] = useState<string>();
  const [failed, setFailed] = useState(false);
  const renewedAt = useRef(0);
  const renewing = useRef<Promise<string | undefined> | null>(null);
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const wantsPlay = useRef(false);
  const url = localAttachmentUrl(s3Key) ?? renewed ?? attachment.url;

  async function fetchLink(): Promise<string | undefined> {
    try {
      const query = new URLSearchParams({ conversationId, s3Key });
      const { url } = await apiFetch<AttachmentUrlResponse>(`/attachments/url?${query}`, await getToken());
      renewedAt.current = Date.now();
      setRenewed(url);
      return url;
    } catch {
      setFailed(true);
    }
  }
  /** One request at a time, whoever asks for it. */
  function renew() {
    renewing.current ??= fetchLink().finally(() => (renewing.current = null));
    return renewing.current;
  }
  function onError() {
    // A new link that does not work either means the file is the problem.
    if (Date.now() - renewedAt.current < 10_000) setFailed(true);
    else void renew();
  }

  // Messages that arrive in real time carry no link.
  useEffect(() => {
    if (!url) void renew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  // Playing a link that had expired renews it; carry on without another press.
  useEffect(() => {
    if (renewed && wantsPlay.current) mediaRef.current?.play().catch(() => {});
  }, [renewed]);

  function openRenewed(e: MouseEvent) {
    if (!url || !hasExpired(url)) return;
    e.preventDefault();
    // Opened before waiting, or the browser would take it for a pop-up.
    const tab = window.open("", "_blank");
    if (!tab) return;
    tab.opener = null;
    void renew().then((fresh) => (fresh ? (tab.location.href = fresh) : tab.close()));
  }

  if (failed) {
    return (
      <p className="muted">
        {LABELS[type]} no disponible.{" "}
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            renewedAt.current = 0;
            setFailed(false);
            void renew();
          }}
        >
          Reintentar
        </button>
      </p>
    );
  }
  if (type === "audio") {
    return (
      <audio
        ref={mediaRef}
        src={url}
        controls
        onPlay={() => (wantsPlay.current = true)}
        onPause={() => (wantsPlay.current = false)}
        onError={onError}
      />
    );
  }
  if (type === "video") {
    return (
      <video
        ref={mediaRef}
        src={url}
        controls
        preload="metadata"
        style={boxFor(attachment)}
        onPlay={() => (wantsPlay.current = true)}
        onPause={() => (wantsPlay.current = false)}
        onError={onError}
      />
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={openRenewed}>
      <img
        src={url}
        alt="Imagen adjunta, ábrela para verla completa"
        style={boxFor(attachment)}
        onError={onError}
      />
    </a>
  );
}
