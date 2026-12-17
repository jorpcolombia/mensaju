"use client";

import { useAuth } from "@clerk/nextjs";
import type { AccountReport, AdminSearchResponse, ReportStatus } from "@messages/shared-types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "../../lib/api";
import { friendlyError } from "../../lib/errors";
import type { Text } from "../../lib/i18n";
import { formatDate } from "../../lib/labels";
import { useT } from "../I18n";
import { SearchIcon } from "../Icons";
import { StatusBadge } from "../StatusBadge";

const REPORT_STATUS: Record<ReportStatus, Text> = {
  open: "Por revisar",
  actioned: "Con medidas",
  dismissed: "Descartado",
};

/** The page of an account in the review: its own, or its organization's. */
const accountPage = (a: { id: string; organizationId?: string }) =>
  a.organizationId ? `/admin/organizations/${a.organizationId}` : `/admin/accounts/${a.id}`;

const reportAccountPage = (r: AccountReport) => accountPage({ id: r.accountId, organizationId: r.organizationId });

/** One box for organizations, accounts and reports; the query stays in the address so it can be shared. */
export function AdminSearch({ initial }: { initial: string }) {
  const t = useT();
  const { getToken } = useAuth();
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [query, setQuery] = useState(initial.trim());
  const [result, setResult] = useState<AdminSearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setResult(null);
    setError(null);
    if (query.length < 2) return;
    let current = true;
    void (async () => {
      try {
        const res = await apiFetch<AdminSearchResponse>(
          `/admin/search?q=${encodeURIComponent(query)}`,
          await getToken(),
        );
        if (current) setResult(res);
      } catch (err) {
        if (current) setError(friendlyError(t, err, t("No pudimos buscar. Inténtalo de nuevo.")));
      }
    })();
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const q = text.trim();
    setQuery(q);
    router.replace(q ? `/admin/search?q=${encodeURIComponent(q)}` : "/admin/search");
  }

  const empty =
    result && result.organizations.length + result.accounts.length + result.reports.length === 0;

  return (
    <main>
      <h1>{t("Buscar")}</h1>
      <form onSubmit={submit} role="search">
        <label className="buscador admin-buscador">
          <SearchIcon />
          <input
            type="search"
            className="input"
            autoFocus
            aria-label={t("Buscar organizaciones, cuentas y reportes")}
            placeholder={t("Nombre, enlace, sitio web, dueño, nota o id")}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
      </form>
      {query.length === 1 && <p className="muted">{t("Escribe al menos 2 letras.")}</p>}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {query.length >= 2 && !result && !error && <p className="muted">{t("Buscando…")}</p>}
      {empty && (
        <section>
          <p className="muted">{t("No encontramos nada con «{0}».", query)}</p>
        </section>
      )}

      {result && result.organizations.length > 0 && (
        <section>
          <h2>{t("Organizaciones")}</h2>
          <ul className="lista">
            {result.organizations.map((o) => (
              <li key={o.id}>
                <div className="crece">
                  <Link href={`/admin/organizations/${o.id}`}>
                    <strong>{o.name}</strong>
                  </Link>
                  <div className="muted">
                    {t("Creada el {0}", formatDate(t, o.createdAt))}
                  </div>
                </div>
                <StatusBadge status={o.approvalStatus} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {result && result.accounts.length > 0 && (
        <section>
          <h2>{t("Cuentas")}</h2>
          <ul className="lista">
            {result.accounts.map((a) => (
              <li key={a.id}>
                <div className="crece">
                  <Link href={accountPage(a)}>
                    <strong>{a.name}</strong>
                  </Link>
                  <div className="muted">
                    {a.ownerType === "individual" ? t("Cuenta personal") : t("Cuenta de organización")}
                    {a.ownerName && ` · ${a.ownerName}`}
                    {a.linkName && ` · /m/${a.linkName}`}
                  </div>
                </div>
                <StatusBadge status={a.approvalStatus} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {result && result.reports.length > 0 && (
        <section>
          <h2>{t("Reportes")}</h2>
          <ul className="lista">
            {result.reports.map((r) => (
              <li key={r.id}>
                <div className="crece">
                  <Link href={reportAccountPage(r)}>
                    <strong>{r.accountName ?? t("Cuenta eliminada")}</strong>
                  </Link>
                  <div className="muted">
                    {t("Reportada el {0}", formatDate(t, r.createdAt))}
                    {r.note && ` · «${r.note.length > 120 ? `${r.note.slice(0, 120)}…` : r.note}»`}
                  </div>
                </div>
                <span className={`badge ${r.status === "open" ? "pending" : "approved"}`}>
                  {t(REPORT_STATUS[r.status])}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
