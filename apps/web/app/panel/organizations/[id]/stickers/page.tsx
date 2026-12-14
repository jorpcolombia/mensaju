"use client";

import type { ListStickerPacksResponse, StickerPack } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";
import { apiFetch } from "../../../../../lib/api";
import { useT } from "../../../../../components/I18n";

const MAX_PER_PACK = 30;

/** What the sticker shows, taken from the file's name: "muchas-gracias.png" is "muchas gracias". */
const labelFrom = (file: File) =>
  file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_\s]+/g, " ")
    .trim()
    .slice(0, 60) || "Sticker";

export default function OrganizationStickersPage() {
  const t = useT();
  const { path, call, run, fail, getToken } = useOrganizationSettings();
  const [packs, setPacks] = useState<StickerPack[] | null>(null);
  const [name, setName] = useState("");
  const [uploading, setUploading] = useState<{ packId: string; done: number; total: number } | null>(null);
  const base = `${path}/sticker-packs`;

  async function load() {
    setPacks((await call<ListStickerPacksResponse>(base)).packs);
  }
  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function upload(packId: string, files: File[]) {
    setUploading({ packId, done: 0, total: files.length });
    try {
      await run(
        async () => {
          try {
            for (const [i, file] of files.entries()) {
              await apiFetch(
                `${base}/${packId}/stickers?label=${encodeURIComponent(labelFrom(file))}`,
                await getToken(),
                { method: "POST", headers: { "Content-Type": file.type || "image/png" }, body: file },
              );
              setUploading({ packId, done: i + 1, total: files.length });
            }
          } finally {
            // Show those that did go up, also when one fails.
            await load();
          }
        },
        files.length === 1 ? t("Sticker agregado.") : t("Stickers agregados."),
      );
    } finally {
      setUploading(null);
    }
  }

  return (
    <>
      <section>
        <h2>{t("Stickers")}</h2>
        <p className="muted">
          {t(
            "Los paquetes que crees aparecen en todas las conversaciones de la organización, y tus clientes también pueden usarlos. Los de Mensaju siempre están disponibles.",
          )}
        </p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await call(base, "POST", { name: name.trim() });
              setName("");
              await load();
            }, t("Paquete creado. Ahora agrégale stickers."));
          }}
        >
          <label className="field">
            <span>{t("Nombre del nuevo paquete")}</span>
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </label>
          <button className="btn primary" disabled={!name.trim()}>
            {t("Crear paquete")}
          </button>
        </form>
      </section>
      {packs?.map((pack) => {
        const busy = uploading?.packId === pack.id;
        const full = pack.stickers.length >= MAX_PER_PACK;
        return (
          <section key={pack.id} aria-label={t("Paquete {0}", pack.name)}>
            <h2>{pack.name}</h2>
            <p className="muted">
              {pack.stickers.length > 0
                ? t("{0} de {1} stickers", pack.stickers.length, MAX_PER_PACK)
                : t(
                    "Agrega imágenes PNG, JPG, WebP o GIF de hasta 5 MB. Se ven mejor cuadradas y con fondo transparente. El nombre del archivo describe el sticker a quienes no pueden verlo.",
                  )}
            </p>
            {pack.stickers.length > 0 && (
              <ul className="stickers-paquete">
                {pack.stickers.map((s) => (
                  <li key={s.id}>
                    <img src={s.url} alt={s.label} width={96} height={96} loading="lazy" />
                    <button
                      type="button"
                      className="link-btn"
                      aria-label={t("Quitar sticker {0}", s.label)}
                      onClick={() =>
                        void run(async () => {
                          await call(`${base}/${pack.id}/stickers/${s.id}`, "DELETE");
                          await load();
                        }, t("Sticker quitado. Sigue viéndose en los mensajes donde ya se envió."))
                      }
                    >
                      {t("Quitar")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="row">
              <label className="btn primary subir" aria-disabled={busy || full}>
                {busy ? t("Subiendo {0} de {1}…", uploading.done + 1, uploading.total) : t("Agregar stickers")}
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  disabled={uploading !== null || full}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    if (files.length) void upload(pack.id, files);
                  }}
                />
              </label>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  if (
                    !window.confirm(
                      t("¿Eliminar el paquete {0}? Los mensajes ya enviados conservan sus stickers.", pack.name),
                    )
                  ) {
                    return;
                  }
                  void run(async () => {
                    await call(`${base}/${pack.id}`, "DELETE");
                    await load();
                  }, t("Paquete eliminado."));
                }}
              >
                {t("Eliminar paquete")}
              </button>
            </div>
          </section>
        );
      })}
    </>
  );
}
