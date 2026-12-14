import type { Attachment, AttachmentUrlResponse } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "./api";
import { localAttachmentUrl } from "./outbox";

export interface AttachmentSource {
  attachment: Attachment;
  conversationId: string;
  getToken: () => Promise<string | null>;
}

/** Download links are temporary and say in their query when they end. */
export function hasExpired(url: string): boolean {
  if (url.startsWith("blob:")) return false;
  const params = new URL(url, window.location.href).searchParams;
  const signed = params.get("X-Amz-Date")?.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/);
  if (!signed) return false;
  const [, y, mo, d, h, mi, s] = signed.map(Number);
  return Date.UTC(y!, mo! - 1, d, h, mi, s) + Number(params.get("X-Amz-Expires")) * 1000 < Date.now();
}

/** A file's link, renewed when it is missing or stops working. */
export function useAttachmentUrl({ attachment, conversationId, getToken }: AttachmentSource) {
  const { s3Key } = attachment;
  const [renewed, setRenewed] = useState<string>();
  const [failed, setFailed] = useState(false);
  const renewedAt = useRef(0);
  const renewing = useRef<Promise<string | undefined> | null>(null);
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

  // Messages that arrive in real time carry no link.
  useEffect(() => {
    if (!url) void renew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  return {
    url,
    renewed,
    renew,
    failed,
    retry() {
      renewedAt.current = 0;
      setFailed(false);
      void renew();
    },
    onError() {
      // A new link that does not work either means the file is the problem.
      if (Date.now() - renewedAt.current < 10_000) setFailed(true);
      else void renew();
    },
  };
}
