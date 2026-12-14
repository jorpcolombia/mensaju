"use client";

import type { PlanStatus } from "@messages/shared-types";
import { formatNumber } from "../lib/plans";
import { useT } from "./I18n";

function Meter({ label, used, limit }: { label: string; used: number; limit?: number }) {
  const t = useT();
  return (
    <div className="consumo">
      <div>
        <span>{label}</span>
        <strong>
          {limit
            ? t("{0} de {1}", formatNumber(t, used), formatNumber(t, limit))
            : t("{0} · sin límite", formatNumber(t, used))}
        </strong>
      </div>
      {limit && <progress value={Math.min(used, limit)} max={limit} aria-label={label} data-lleno={used >= limit} />}
    </div>
  );
}

/** What an organization or personal account has used of its plan. */
export function PlanUsage({ plan: { limits, usage } }: { plan: PlanStatus }) {
  const t = useT();
  return (
    <div className="consumos">
      <Meter label={t("Contactos este mes")} used={usage.contactsThisMonth} limit={limits.contactsPerMonth} />
      <Meter label={t("Mensajes hoy")} used={usage.messagesToday} limit={limits.messagesPerDay} />
      {usage.accounts !== undefined && <Meter label={t("Cuentas")} used={usage.accounts} limit={limits.accounts} />}
    </div>
  );
}
