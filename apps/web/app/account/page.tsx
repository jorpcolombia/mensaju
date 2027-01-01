"use client";

import { useClerk } from "@clerk/nextjs";
import type {
  Conversation,
  CustomerDataExport,
  CustomerPrivacy,
  ListConversationsResponse,
} from "@messages/shared-types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "../../components/Avatar";
import { Brand } from "../../components/Brand";
import { ChangePhone } from "../../components/ChangePhone";
import { PhoneQr } from "../../components/PhoneQr";
import { useT } from "../../components/I18n";
import { LanguageMenu } from "../../components/LanguageMenu";
import { ThemeOptions } from "../../components/ThemeOptions";
import { apiFetch, isApiError } from "../../lib/api";
import { useCustomerSession } from "../../lib/customerAuth";
import { friendlyError } from "../../lib/errors";

/**
 * What a customer does with their own data: their phone, entering the app with a QR, the accounts they
 * blocked, a copy of everything, deleting it all.
 */
export default function CustomerAccountPage() {
  const t = useT();
  const router = useRouter();
  const clerk = useClerk();
  const { session, ready, getToken, signOut } = useCustomerSession();
  const [blocked, setBlocked] = useState<Conversation[] | null>(null);
  const [privacy, setPrivacy] = useState<CustomerPrivacy | null>(null);
  const [busy, setBusy] = useState<"export" | "delete" | string | null>(null);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadBlocked() {
    const token = await getToken();
    const [page, settings] = await Promise.all([
      apiFetch<ListConversationsResponse>("/conversations?blocked=true", token),
      apiFetch<CustomerPrivacy>("/customers/me/privacy", token),
    ]);
    setBlocked(page.conversations);
    setPrivacy(settings);
  }

  async function changePrivacy(change: Partial<CustomerPrivacy>) {
    setError(null);
    try {
      setPrivacy(
        await apiFetch<CustomerPrivacy>("/customers/me/privacy", await getToken(), {
          method: "PUT",
          body: JSON.stringify(change),
        }),
      );
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
    }
  }

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    loadBlocked().catch((err) => {
      if (isApiError(err, 401)) {
        signOut();
        router.replace("/login");
      } else setError(friendlyError(t, err));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, session?.customerId]);

  async function unblock(id: string) {
    setBusy(id);
    setError(null);
    try {
      await apiFetch(`/conversations/${id}/block`, await getToken(), { method: "DELETE" });
      await loadBlocked();
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos guardar el cambio. Inténtalo de nuevo.")));
    } finally {
      setBusy(null);
    }
  }

  async function download() {
    setBusy("export");
    setError(null);
    try {
      const data = await apiFetch<CustomerDataExport>("/customers/me/export", await getToken());
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `mensaju-${data.exportedAt.slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos preparar tus datos. Inténtalo de nuevo.")));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    setError(null);
    try {
      await apiFetch("/customers/me", await getToken(), { method: "DELETE" });
      const withClerk = session?.clerk;
      signOut();
      if (withClerk) await clerk.signOut({ redirectUrl: "/login" });
      else router.replace("/login");
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos borrar tus datos. Inténtalo de nuevo.")));
      setBusy(null);
    }
  }

  if (!ready || !session) return <p className="hilo-vacio">{t("Cargando…")}</p>;

  return (
    <>
      <header className="barra">
        <Brand href="/conversations" />
        <div className="fin">
          <LanguageMenu />
        </div>
      </header>
      <div className="panel">
        <main>
          <Link href="/conversations">{t("Volver a mis mensajes")}</Link>
          <h1>{t("Tu cuenta")}</h1>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}

          <ChangePhone getToken={getToken} />
          <PhoneQr />

          <section>
            <h2>{t("Apariencia")}</h2>
            <p className="muted">{t("Solo en este navegador.")}</p>
            <div className="stack">
              <ThemeOptions />
            </div>
          </section>

          <section>
            <h2>{t("Privacidad")}</h2>
            {privacy ? (
              <div className="stack">
                <label className="opcion">
                  <input
                    type="checkbox"
                    checked={privacy.showLastSeen}
                    onChange={(e) => void changePrivacy({ showLastSeen: e.target.checked })}
                  />
                  <span>
                    {t("Mostrar cuándo estuve en línea por última vez")}
                    <small className="muted"> {t("Las cuentas que te escriben ven «últ. vez».")}</small>
                  </span>
                </label>
                <label className="opcion">
                  <input
                    type="checkbox"
                    checked={privacy.sendReadReceipts}
                    onChange={(e) => void changePrivacy({ sendReadReceipts: e.target.checked })}
                  />
                  <span>
                    {t("Confirmaciones de lectura")}
                    <small className="muted">
                      {" "}
                      {t("Si las apagas, las cuentas verán tus mensajes como entregados aunque los hayas leído.")}
                    </small>
                  </span>
                </label>
              </div>
            ) : (
              <p className="muted">{t("Cargando…")}</p>
            )}
          </section>

          <section>
            <h2>{t("Cuentas bloqueadas")}</h2>
            <p className="muted">{t("No pueden escribirte. Si desbloqueas una, vuelve a aparecer en tus mensajes.")}</p>
            {blocked === null && <p className="muted">{t("Cargando…")}</p>}
            {blocked?.length === 0 && <p>{t("No has bloqueado ninguna cuenta.")}</p>}
            {blocked && blocked.length > 0 && (
              <ul className="listas">
                {blocked.map((c) => (
                  <li key={c.id} className="fila">
                    <Avatar name={c.accountName ?? "?"} url={c.accountAvatarUrl} />
                    <span className="fila-texto">
                      <strong className="recorta">{c.accountName ?? t("Organización")}</strong>
                    </span>
                    <button type="button" className="btn small" disabled={busy !== null} onClick={() => void unblock(c.id)}>
                      {t("Desbloquear")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2>{t("Descarga tus datos")}</h2>
            <p className="muted">
              {t(
                "Un archivo con tus teléfonos y correos, tus conversaciones y tus reportes. Los enlaces a tus archivos funcionan durante unas horas.",
              )}
            </p>
            <div className="row">
              <button type="button" className="btn" disabled={busy !== null} onClick={() => void download()}>
                {busy === "export" ? t("Preparando…") : t("Descargar")}
              </button>
            </div>
          </section>

          <section>
            <h2>{t("Borra tus datos")}</h2>
            <p>
              {t(
                "Borramos tus teléfonos y correos, tus conversaciones con todas las cuentas y sus archivos, también para esas cuentas. No se puede deshacer.",
              )}
            </p>
            <p className="muted">
              {t(
                "Los reportes que hiciste se quedan, sin tus datos. Si una cuenta vuelve a escribirte, te llegará como una solicitud nueva.",
              )}
            </p>
            <label className="opcion">
              <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
              {t("Entiendo que esto borra todos mis mensajes")}
            </label>
            <div className="row">
              <button type="button" className="btn danger" disabled={!sure || busy !== null} onClick={() => void remove()}>
                {busy === "delete" ? t("Borrando…") : t("Borrar mis datos")}
              </button>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}
