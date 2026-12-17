"use client";

import type { KlipyConfigResponse, KlipyPick, Sticker } from "@messages/shared-types";
import { apiFetch } from "./api";

/**
 * KLIPY's GIFs and stickers. Its terms want the browser itself to search KLIPY and load its files,
 * with nothing of ours in between and in the order KLIPY gives them: our server only hands out the
 * key (`GET /stickers/klipy`) and keeps the address of what is sent.
 */

const API = "https://api.klipy.com/api/v1";
/** G and PG only: these are conversations with businesses. */
const CONTENT_FILTER = "medium";
const PER_PAGE = 24;

export type KlipyKind = "gifs" | "stickers";

interface KlipyFile {
  url: string;
  width: number;
  height: number;
}
type KlipySize = Partial<Record<"gif" | "webp" | "png" | "jpg" | "mp4" | "webm", KlipyFile>>;
export interface KlipyItem {
  id: number;
  slug: string;
  title?: string;
  type: string;
  file?: Partial<Record<"hd" | "md" | "sm" | "xs", KlipySize>>;
}
interface KlipyPage {
  result: boolean;
  data?: { data: KlipyItem[]; has_next: boolean; current_page: number };
}

let config: Promise<KlipyConfigResponse> | null = null;

/** Asked once per page load; a failure is asked again next time. */
export function klipyConfig(token: string | null): Promise<KlipyConfigResponse> {
  config ??= apiFetch<KlipyConfigResponse>("/stickers/klipy", token).catch((err: unknown) => {
    config = null;
    throw err;
  });
  return config;
}

/** The person's country, as KLIPY's `locale` wants it (es-CO → co), when the browser says it. */
function locale(): string | undefined {
  const region = navigator.language.split("-")[1];
  return region && /^[A-Za-z]{2}$/.test(region) ? region.toLowerCase() : undefined;
}

export async function searchKlipy(
  { appKey, customerId }: KlipyConfigResponse,
  kind: KlipyKind,
  q: string,
  page: number,
  signal?: AbortSignal,
): Promise<{ items: KlipyItem[]; hasNext: boolean }> {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(PER_PAGE),
    customer_id: customerId,
    content_filter: CONTENT_FILTER,
  });
  const country = locale();
  if (country) params.set("locale", country);
  if (q) params.set("q", q);
  const path = q ? "search" : "trending";
  const res = await fetch(`${API}/${encodeURIComponent(appKey!)}/${kind}/${path}?${params}`, { signal });
  if (!res.ok) throw new Error("klipy_unavailable");
  const body = (await res.json()) as KlipyPage;
  if (!body.result || !body.data) throw new Error("klipy_unavailable");
  return { items: body.data.data, hasNext: body.data.has_next };
}

/** Tells KLIPY what was sent, which it uses to rank. Best effort: sending never waits for it. */
export function shareKlipy({ appKey, customerId }: KlipyConfigResponse, kind: KlipyKind, slug: string, q: string) {
  void fetch(`${API}/${encodeURIComponent(appKey!)}/${kind}/share/${encodeURIComponent(slug)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customer_id: customerId, q }),
    keepalive: true,
  }).catch(() => {});
}

/** The file shown in the picker, small. */
export function klipyThumb(item: KlipyItem): KlipyFile | undefined {
  const size = item.file?.sm ?? item.file?.xs ?? item.file?.md;
  return size?.webp ?? size?.gif ?? size?.png;
}

/** What goes in the message: medium size, animated WebP (a GIF where there is none). */
export function klipyPick(item: KlipyItem, kind: KlipyKind): KlipyPick | null {
  const size = item.file?.md ?? item.file?.sm ?? item.file?.hd;
  const file = size?.webp ?? size?.gif ?? size?.png;
  if (!file) return null;
  return {
    type: kind === "gifs" ? "gif" : "sticker",
    slug: item.slug,
    title: item.title?.trim().slice(0, 120) || undefined,
    url: file.url,
    width: file.width || undefined,
    height: file.height || undefined,
  };
}

/** How a pick shows in the thread while it is being sent: as the server will give it back. */
export function klipyAsSticker(pick: KlipyPick): Sticker {
  return {
    id: `klipy:${pick.slug}`,
    url: pick.url,
    label: pick.title || (pick.type === "gif" ? "GIF" : "Sticker"),
    animated: true,
    provider: "klipy",
    ...(pick.type === "gif" ? { gif: true } : {}),
    width: pick.width,
    height: pick.height,
  };
}

/** The other way round, to send again what is on screen (the outbox keeps stickers). */
export function stickerAsKlipy(sticker: Sticker): KlipyPick | undefined {
  if (sticker.provider !== "klipy") return undefined;
  return {
    type: sticker.gif ? "gif" : "sticker",
    slug: sticker.id.replace(/^klipy:/, ""),
    title: sticker.label,
    url: sticker.url,
    width: sticker.width,
    height: sticker.height,
  };
}
