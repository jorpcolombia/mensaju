import type { ApprovalStatus } from "@messages/shared-types";
import Link from "next/link";
import { formatDate } from "../../lib/labels";
import { StatusBadge } from "../StatusBadge";

export type QueueFilter = "requested" | "all" | ApprovalStatus;

const FILTERS: { value: QueueFilter; label: string }[] = [
  { value: "requested", label: "Por revisar" },
  { value: "pending", label: "Sin verificar" },
  { value: "approved", label: "Verificadas" },
  { value: "rejected", label: "No aprobadas" },
  { value: "suspended", label: "Suspendidas" },
  { value: "all", label: "Todas" },
];

export const queueQuery = (filter: QueueFilter) =>
  filter === "all" ? "" : filter === "requested" ? "?requested=true" : `?status=${filter}`;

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
  return (
    <>
      <div className="filtros" role="group" aria-label="Filtrar">
        {FILTERS.map(({ value, label }) => (
          <button key={value} aria-pressed={filter === value} onClick={() => onFilter(value)}>
            {label}
          </button>
        ))}
      </div>
      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : (
        <section>
          {!items && <p className="muted">Cargando…</p>}
          {items?.length === 0 && (
            <p className="muted">
              {filter === "requested" ? "No hay solicitudes por revisar." : "No hay ninguna con este estado."}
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
                        ? `Pidió verificación el ${formatDate(item.verificationRequestedAt)}`
                        : `Creada el ${formatDate(item.createdAt)}`}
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
