"use client";

import type { MessageLocation } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./Icons";
import { useT } from "./I18n";

/** Where it is on a map that opens in another tab. Nothing is loaded from the map's site until then. */
export function mapUrl({ latitude, longitude }: Pick<MessageLocation, "latitude" | "longitude">): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
}

/** Sends where the person is now, with a name for the place if they want. */
export function LocationDialog({ onSend, onClose }: { onSend: (location: MessageLocation) => void; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [place, setPlace] = useState<{ latitude: number; longitude: number } | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current!.showModal();
    if (!navigator.geolocation) {
      setError(t("Este navegador no puede saber dónde estás."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setPlace({ latitude: Number(coords.latitude.toFixed(6)), longitude: Number(coords.longitude.toFixed(6)) }),
      () => setError(t("No pudimos saber dónde estás. Revisa que el navegador tenga permiso para ver tu ubicación.")),
      { enableHighAccuracy: true, timeout: 15000 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="ubicacion-titulo" onClose={onClose}>
      <header>
        <h2 id="ubicacion-titulo">{t("Enviar ubicación")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <div className="dialogo-cuerpo">
        {place ? (
          <p>
            {t("Tu ubicación actual:")}{" "}
            <a href={mapUrl(place)} target="_blank" rel="noopener noreferrer">
              {place.latitude}, {place.longitude}
            </a>
          </p>
        ) : (
          !error && <p className="muted">{t("Buscando dónde estás…")}</p>
        )}
        <label className="stack">
          <span>{t("Nombre del lugar (opcional)")}</span>
          <input className="input" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="stack">
          <span>{t("Dirección (opcional)")}</span>
          <input className="input" maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} />
        </label>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
      </div>
      <footer>
        <button type="button" className="btn" onClick={() => ref.current!.close()}>
          {t("Cancelar")}
        </button>
        <button
          type="button"
          className="btn primary"
          disabled={!place}
          onClick={() => {
            onSend({ ...place!, name: name.trim() || undefined, address: address.trim() || undefined });
            ref.current!.close();
          }}
        >
          {t("Enviar")}
        </button>
      </footer>
    </dialog>
  );
}
