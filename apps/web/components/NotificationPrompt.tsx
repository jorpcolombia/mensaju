"use client";

import { useEffect, useState } from "react";
import { friendlyError } from "../lib/errors";
import {
  notificationsOwner,
  notificationState,
  turnOnNotifications,
  type NotificationOwner,
  type NotificationState,
} from "../lib/notifications";
import { useT } from "./I18n";

const LATER_KEY = "messages.notificationsLater";
const LATER_MS = 30 * 24 * 60 * 60 * 1000;

function wasPutOff(): boolean {
  try {
    return Date.now() - Number(window.localStorage.getItem(LATER_KEY)) < LATER_MS;
  } catch {
    return false;
  }
}

/** Offers to turn notifications on, and keeps them working once they are. */
export function NotificationPrompt({
  owner,
  getToken,
}: {
  owner: NotificationOwner;
  getToken: () => Promise<string | null>;
}) {
  const t = useT();
  const [state, setState] = useState<NotificationState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const now = notificationState();
    const taken = notificationsOwner();
    if (now === "on" && (!taken || taken === owner)) {
      // Addresses expire and people sign out and back in: each visit registers it again.
      turnOnNotifications(owner, getToken).catch(() => {});
    } else if (!wasPutOff()) {
      setState(now === "on" ? "ask" : now);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner]);

  async function turnOn() {
    setBusy(true);
    setError(null);
    try {
      setState(await turnOnNotifications(owner, getToken));
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos activar las notificaciones en este navegador.")));
    } finally {
      setBusy(false);
    }
  }
  function later() {
    setState(null);
    try {
      window.localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {
      // It will ask again on the next visit.
    }
  }

  if (state !== "ask" && state !== "install") return null;
  return (
    <div className="aviso">
      <p>
        {state === "install"
          ? t("Para recibir notificaciones en tu iPhone, pulsa Compartir y luego Agregar a inicio.")
          : t("Activa las notificaciones para enterarte cuando te escriban.")}
      </p>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {state === "ask" && (
        <button type="button" className="btn small primary" disabled={busy} onClick={() => void turnOn()}>
          {busy ? t("Activando…") : t("Activar")}
        </button>
      )}
      <button type="button" className="btn small" onClick={later}>
        {state === "ask" ? t("Ahora no") : t("Entendido")}
      </button>
    </div>
  );
}
