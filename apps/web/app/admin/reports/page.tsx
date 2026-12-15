"use client";

import { useAuth } from "@clerk/nextjs";
import type { AccountReport, ListAccountReportsResponse, ReportReason, ReportStatus } from "@messages/shared-types";
import { translatePreview } from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "../../../components/I18n";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";
import type { Text } from "../../../lib/i18n";
import { formatDateTime } from "../../../lib/labels";

const FILTERS: { value: ReportStatus; label: Text }[] = [
  { value: "open", label: "Por revisar" },
  { value: "actioned", label: "Con medidas" },
  { value: "dismissed", label: "Descartados" },
];

const REASONS: Record<ReportReason, Text> = {
  spam: "Mensajes que no pidió (spam)",
  scam: "Fraude o engaño",
  offensive: "Contenido ofensivo o amenazas",
  other: "Otro motivo",
};

/** What customers reported, with the last messages as they were then. */
export default function ReportsPage() {
  const t = useT();
  const { getToken } = useAuth();
  const [filter, setFilter] = useState<ReportStatus>("open");
  const [reports, setReports] = useState<AccountReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await apiFetch<ListAccountReportsResponse>(`/admin/reports?status=${filter}`, await getToken());
    setReports(res.reports);
    setError(null);
  }
  useEffect(() => {
    setReports(null);
    load().catch((err) => setError(friendlyError(t, err, t("No pudimos cargar los reportes. Recarga la página."))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function close(report: AccountReport, status: Exclude<ReportStatus, "open">) {
    try {
      await apiFetch(`/admin/reports/${report.id}`, await getToken(), { method: "PUT", body: JSON.stringify({ status }) });
      await load();
    } catch (err) {
      setError(friendlyError(t, err));
    }
  }

  const accountPage = (r: AccountReport) =>
    r.organizationId ? `/admin/organizations/${r.organizationId}` : `/admin/accounts/${r.accountId}`;

  return (
    <main>
      <h1>{t("Reportes")}</h1>
      <p className="muted">
        {t("Lo que las personas reportaron de las cuentas que les escriben. Para suspender una cuenta, ábrela y suspéndela desde su página.")}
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
      {!reports && !error && <p className="muted">{t("Cargando…")}</p>}
      {reports?.length === 0 && (
        <section>
          <p className="muted">{filter === "open" ? t("No hay reportes por revisar.") : t("No hay reportes con este estado.")}</p>
        </section>
      )}
      {reports?.map((r) => (
        <section key={r.id} className="reporte">
          <div className="row">
            <Link href={accountPage(r)}>
              <strong>{r.accountName ?? t("Cuenta eliminada")}</strong>
            </Link>
            <span className="badge suspended">{t(REASONS[r.reason])}</span>
            {r.openReportsOfAccount && r.openReportsOfAccount > 1 && (
              <span className="badge pending">{t("{0} reportes abiertos de esta cuenta", r.openReportsOfAccount)}</span>
            )}
          </div>
          <p className="muted">{t("Reportada el {0}", formatDateTime(t, r.createdAt))}</p>
          {r.note && <blockquote>{r.note}</blockquote>}
          {r.messages.length > 0 && (
            <ol aria-label={t("Últimos mensajes")}>
              {r.messages.map((m, i) => (
                <li key={i}>
                  <span>
                    {m.senderType === "agent" ? t("La cuenta") : t("La persona")} · {formatDateTime(t, m.createdAt)}
                  </span>
                  <div>{translatePreview(m.preview, t.language)}</div>
                </li>
              ))}
            </ol>
          )}
          {r.status === "open" && (
            <div className="row">
              <button className="btn small" onClick={() => void close(r, "dismissed")}>
                {t("Descartar")}
              </button>
              <button className="btn small primary" onClick={() => void close(r, "actioned")}>
                {t("Marcar como atendido")}
              </button>
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
