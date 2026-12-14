"use client";

import type { Text } from "../../lib/i18n";
import type { ApprovalStatus } from "@messages/shared-types";
import Link from "next/link";
import { formatDate } from "../../lib/labels";
import { StatusBadge } from "../StatusBadge";
import { useT } from "../I18n";

export type QueueFilter = "all" | ApprovalStatus;

const FILTERS: { value: QueueFilter; label: Text }[] = [
  // Also those that have not asked to be verified; the API puts the ones that did first.
  { value: "pending", label: "Por revisar" },
  { value: "approved", label: "Verificadas" },
  { value: "rejected", label: "No aprobadas" },
  { value: "suspended", label: "Suspendidas" },
  { value: "all", label: "Todas" },
];

export const queueQuery = (filter: QueueFilter) => (filter === "all" ? "" : `?status=${filter}`);

interface QueueItem {
  id: string;
  name: string;
  ownerName?: string;
  approvalStatus: ApprovalStatus;
  verificationRequestedAt?: string;
  createdAt: string;
}

/** Filterable list of organizations or personal accounts awaiting (or past) review. */
export function ReviewQueue({
  items,
  basePath,
  filter,
  onFilter,
  error,
}: {
  /** null while loading. */
  items: QueueItem[] | null;
  basePath: string;
  filter: QueueFilter;
  onFilter: (next: QueueFilter) => void;
  error: string | null;
}) {
  const t = useT();
  return (
    <>
      <div className="filtros" role="group" aria-label={t("Filtrar")}>
        {FILTERS.map(({ value, label }) => (
          <button key={value} aria-pressed={filter === value} onClick={() => onFilter(value)}>
            {t(label)}
          </button>
        ))}
      </div>
      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : (
        <section>
          {!items && <p className="muted">{t("Cargando…")}</p>}
          {items?.length === 0 && (
            <p className="muted">
              {filter === "pending" ? t("No hay ninguna por revisar.") : t("No hay ninguna con este estado.")}
            </p>
          )}
          {items && items.length > 0 && (
            <ul className="lista">
              {items.map((item) => (
                <li key={item.id}>
                  <div className="crece">
                    <Link href={`${basePath}/${item.id}`}>
                      <strong>{item.name}</strong>
                    </Link>
                    <div className="muted">
                      {item.ownerName && `${item.ownerName} · `}
                      {item.verificationRequestedAt
                        ? t("Pidió verificación el {0}", formatDate(t, item.verificationRequestedAt))
                        : t("Creada el {0}", formatDate(t, item.createdAt))}
                      {!item.verificationRequestedAt &&
                        item.approvalStatus === "pending" &&
                        ` · ${t("No ha pedido verificación")}`}
                    </div>
                  </div>
                  <StatusBadge status={item.approvalStatus} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
