"use client";

import type { Sticker } from "@messages/shared-types";
import { useRef, useState } from "react";
import { friendlyError } from "../lib/errors";
import { addRecent, readRecent } from "../lib/recent";
import type { useStickers } from "../lib/stickers";
import { ClockIcon, StarIcon } from "./Icons";
import { useT } from "./I18n";

const RECENT_KEY = "messages.recentStickers";
const RECENT_MAX = 16;

export function StickerPicker({
  stickers: { data, error, load },
  onPick,
}: {
  stickers: ReturnType<typeof useStickers>;
  onPick: (sticker: Sticker) => void;
}) {
  const t = useT();
  // Read once, so the row does not shuffle under the finger.
  const [recent] = useState(() => readRecent<string>(RECENT_KEY));
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!data) {
    return (
      <div className="expresiones-lista">
        {error ? (
          <p className="alert" role="alert">
            {friendlyError(t, error, t("No pudimos cargar los stickers."))}{" "}
            <button type="button" className="link-btn" onClick={() => void load()}>
              {t("Reintentar")}
            </button>
          </p>
        ) : (
          <p className="muted">{t("Cargando…")}</p>
        )}
      </div>
    );
  }

  // What was used in another conversation may not be on offer in this one.
  const usable = new Map([...data.packs.flatMap((p) => p.stickers), ...data.favorites].map((s) => [s.id, s]));
  const sections = [
    {
      id: "recientes",
      name: t("Recientes"),
      icon: <ClockIcon />,
      stickers: recent.flatMap((id) => usable.get(id) ?? []),
    },
    { id: "favoritos", name: t("Favoritos"), icon: <StarIcon />, stickers: data.favorites },
    ...data.packs.map((p) => ({ ...p, icon: <img src={p.stickers[0]?.url} alt="" /> })),
  ].filter((s) => s.stickers.length > 0);

  return (
    <>
      <nav className="pestanas-iconos" aria-label={t("Paquetes de stickers")}>
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-label={s.name}
            title={s.name}
            onClick={() => {
              const list = scrollRef.current!;
              list.scrollTop = list.querySelector<HTMLElement>(`[data-seccion="${s.id}"]`)!.offsetTop;
            }}
          >
            {s.icon}
          </button>
        ))}
      </nav>
      <div className="expresiones-lista" ref={scrollRef}>
        {sections.map((s) => (
          <section key={s.id} data-seccion={s.id} aria-label={s.name}>
            <h3>{s.name}</h3>
            <div className="pegatinas">
              {s.stickers.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  aria-label={t("Enviar sticker {0}", sticker.label)}
                  onClick={() => {
                    addRecent(RECENT_KEY, sticker.id, RECENT_MAX);
                    onPick(sticker);
                  }}
                >
                  <img src={sticker.url} alt="" loading="lazy" width={92} height={92} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
