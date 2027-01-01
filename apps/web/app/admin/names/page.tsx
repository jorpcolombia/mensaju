"use client";

import { useAuth } from "@clerk/nextjs";
import type { AdminNameReview, ListNameReviewsResponse } from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "../../../components/I18n";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";
import type { Text } from "../../../lib/i18n";
import { formatDateTime } from "../../../lib/labels";

type Status = "pending" | "rejected";
const FILTERS: { value: Status; label: Text }[] = [
  { value: "pending", label: "Por revisar" },
  { value: "rejected", label: "Rechazados" },
];

/** Names and links that matched a well-known brand or an insult, which wait for a decision. */
export default function NameReviewsPage() {
  const t = useT();
  const { getToken } = useAuth();
  const [filter, setFilter] = useState<Status>("pending");
  const [reviews, setReviews] = useState<AdminNameReview[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await apiFetch<ListNameReviewsResponse>(`/admin/name-reviews?status=${filter}`, await getToken());
    setReviews(res.reviews);
    setError(null);
  }
  useEffect(() => {
    setReviews(null);
    load().catch((err) => setError(friendlyError(t, err, t("No pudimos cargar los nombres. Recarga la página."))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function decide(r: AdminNameReview, action: "approve" | "reject") {
    try {
      const path = `/admin/name-reviews/${r.kind === "organization" ? "organizations" : "accounts"}/${r.id}/${action}`;
      await apiFetch(path, await getToken(), {
        method: "POST",
        body: JSON.stringify({ note: notes[r.id]?.trim() || undefined }),
      });
      await load();
    } catch (err) {
      setError(friendlyError(t, err));
    }
  }

  const page = (r: AdminNameReview) =>
    r.kind === "organization"
      ? `/admin/organizations/${r.id}`
      : r.organizationId
        ? `/admin/organizations/${r.organizationId}`
        : `/admin/accounts/${r.id}`;

  return (
    <main>
      <h1>{t("Nombres")}</h1>
      <p className="muted">
        {t(
          "Nombres y enlaces que coinciden con una marca conocida o una palabra ofensiva. Hasta que los apruebes, la organización o la cuenta sigue con el nombre que tenía.",
        )}
      </p>
      <div className="filtros" role="group" aria-label={t("Filtrar")}>
        {FILTERS.map(({ value, label }) => (
          <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {t(label)}
          </button>
        ))}
      </div>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {!reviews && !error && <p className="muted">{t("Cargando…")}</p>}
      {reviews?.length === 0 && (
        <section>
          <p className="muted">{filter === "pending" ? t("No hay nombres por revisar.") : t("No hay nombres rechazados.")}</p>
        </section>
      )}
      {reviews?.map((r) => (
        <section key={`${r.kind}-${r.id}`}>
          <div className="row">
            <Link href={page(r)}>
              <strong>{r.currentName}</strong>
            </Link>
            <span className="badge">
              {r.kind === "organization"
                ? t("Organización")
                : r.organizationName
                  ? t("Cuenta de {0}", r.organizationName)
                  : t("Cuenta personal")}
            </span>
          </div>
          {r.review.name && <p>{t("Pide llamarse: {0}", r.review.name)}</p>}
          {r.review.linkName && <p>{t("Pide el enlace: /m/{0}", r.review.linkName)}</p>}
          <p>
            <span className="badge suspended">{t("Coincide con: {0}", r.review.terms.join(", "))}</span>
          </p>
          <p className="muted">
            {r.requestedByName
              ? t("Lo pidió {0} el {1}", r.requestedByName, formatDateTime(t, r.review.requestedAt))
              : t("Pedido el {0}", formatDateTime(t, r.review.requestedAt))}
          </p>
          {r.review.decisionNote && <p className="muted">{t("Nota de quien lo revisó: {0}", r.review.decisionNote)}</p>}
          {r.review.status === "pending" && (
            <div className="stack">
              <label className="field">
                <span>{t("Nota para quien lo pidió (opcional)")}</span>
                <textarea
                  value={notes[r.id] ?? ""}
                  maxLength={2000}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                />
                <small>{t("La recibe en el correo con la decisión.")}</small>
              </label>
              <div className="row">
                <button className="btn small" onClick={() => void decide(r, "reject")}>
                  {t("Rechazar")}
                </button>
                <button className="btn small primary" onClick={() => void decide(r, "approve")}>
                  {t("Aprobar")}
                </button>
              </div>
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
