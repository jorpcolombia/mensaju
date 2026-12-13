import type { ApprovalStatus } from "@messages/shared-types";
import { Seal } from "./Icons";

export const STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: "Sin verificar",
  approved: "Verificada",
  rejected: "No aprobada",
  suspended: "Suspendida",
};

export function StatusBadge({ status }: { status: ApprovalStatus }) {
  return (
    <span className={`badge ${status}`}>
      {status === "approved" && <Seal />}
      {STATUS_LABELS[status]}
    </span>
  );
}
