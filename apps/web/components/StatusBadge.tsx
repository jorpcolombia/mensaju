"use client";

import type { ApprovalStatus } from "@messages/shared-types";
import type { Text } from "../lib/i18n";
import { useT } from "./I18n";
import { Seal } from "./Icons";

export const STATUS_LABELS: Record<ApprovalStatus, Text> = {
  pending: "Sin verificar",
  approved: "Verificada",
  rejected: "No aprobada",
  suspended: "Suspendida",
};

export function StatusBadge({ status }: { status: ApprovalStatus }) {
  const t = useT();
  return (
    <span className={`badge ${status}`}>
      {status === "approved" && <Seal />}
      {t(STATUS_LABELS[status])}
    </span>
  );
}
