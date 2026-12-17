"use client";

import type { KlipyConfigResponse, Sticker } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { friendlyError } from "../lib/errors";
import {
  klipyAsSticker,
  klipyConfig,
  klipyPick,
  klipyThumb,
  searchKlipy,
  shareKlipy,
  type KlipyItem,
  type KlipyKind,
} from "../lib/klipy";
import { useT } from "./I18n";

/**
 * GIFs and stickers from KLIPY, in their own tab: KLIPY's terms keep its results apart from other
 * stickers and in the order it gives them, and want "Search KLIPY" in the search box.
 */
export function KlipyPicker({
  getToken,
  onPick,
}: {
  getToken: () => Promise<string | null>;
  onPick: (sticker: Sticker) => void;
}) {
  const t = useT();
  const [config, setConfig] = useState<KlipyConfigResponse | null>(null);
  const [kind, setKind] = useState<KlipyKind>("gifs");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<KlipyItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    void getToken()
      .then(klipyConfig)
      .then((c) => live && setConfig(c))
      .catch((err: unknown) => live && setError(err));
    return () => {
      live = false;
    };
  }, [getToken, attempt]);

  // Searching waits until the person stops typing.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(q.trim()), 350);
    return () => clearTimeout(timer);
  }, [q]);

  // A new search or kind starts again from the first page.
  useEffect(() => {
    setItems([]);
    setPage(1);
    listRef.current?.scrollTo({ top: 0 });
  }, [query, kind]);

  useEffect(() => {
    if (!config?.appKey) return;
    const abort = new AbortController();
    setLoading(true);
    setError(null);
    searchKlipy(config, kind, query, page, abort.signal)
      .then(({ items: found, hasNext: more }) => {
        // Only what KLIPY sends as content: ads are off for this app.
        const content = found.filter((item) => item.type !== "ad");
        setItems((current) => (page === 1 ? content : [...current, ...content]));
        setHasNext(more);
      })
      .catch((err: unknown) => {
        if (!abort.signal.aborted) setError(err);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [config, kind, query, page, attempt]);

  if (config && !config.appKey) {
    return (
      <div className="expresiones-lista">
        <p className="muted">{t("Los GIFs no están disponibles por ahora.")}</p>
      </div>
    );
  }

  return (
    <>
      <div className="klipy-busqueda">
        <div className="filtros" role="group" aria-label={t("Qué buscar")}>
          <button type="button" aria-pressed={kind === "gifs"} onClick={() => setKind("gifs")}>
            {t("GIFs")}
          </button>
          <button type="button" aria-pressed={kind === "stickers"} onClick={() => setKind("stickers")}>
            {t("Stickers")}
          </button>
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          // KLIPY asks for these exact words in its search box.
          placeholder="Search KLIPY"
          aria-label={t("Buscar en KLIPY")}
          enterKeyHint="search"
        />
      </div>
      <div
        className="expresiones-lista"
        ref={listRef}
        onScroll={(e) => {
          const list = e.currentTarget;
          if (hasNext && !loading && list.scrollTop + list.clientHeight > list.scrollHeight - 200) setPage((p) => p + 1);
        }}
      >
        {error ? (
          <p className="alert" role="alert">
            {friendlyError(t, error, t("No pudimos cargar los GIFs."))}{" "}
            <button type="button" className="link-btn" onClick={() => setAttempt((n) => n + 1)}>
              {t("Reintentar")}
            </button>
          </p>
        ) : !loading && config && items.length === 0 ? (
          <p className="muted">{t("No encontramos nada con esa búsqueda.")}</p>
        ) : null}
        <div className={kind === "gifs" ? "klipy-gifs" : "pegatinas"}>
          {items.map((item) => {
            const thumb = klipyThumb(item);
            const pick = klipyPick(item, kind);
            if (!thumb || !pick) return null;
            return (
              <button
                key={item.slug}
                type="button"
                aria-label={kind === "gifs" ? t("Enviar GIF {0}", item.title ?? "") : t("Enviar sticker {0}", item.title ?? "")}
                onClick={() => {
                  shareKlipy(config!, kind, item.slug, query);
                  onPick(klipyAsSticker(pick));
                }}
              >
                <img src={thumb.url} alt="" loading="lazy" width={thumb.width} height={thumb.height} />
              </button>
            );
          })}
        </div>
        {loading && <p className="muted">{t("Cargando…")}</p>}
        <p className="klipy-marca">Powered by KLIPY</p>
      </div>
    </>
  );
}
