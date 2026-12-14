import type { PlanStatus } from "@messages/shared-types";
import { formatNumber } from "../lib/plans";

function Meter({ label, used, limit }: { label: string; used: number; limit?: number }) {
  return (
    <div className="consumo">
      <div>
        <span>{label}</span>
        <strong>
          {formatNumber(used)} {limit ? `de ${formatNumber(limit)}` : "· sin límite"}
        </strong>
      </div>
      {limit && <progress value={Math.min(used, limit)} max={limit} aria-label={label} data-lleno={used >= limit} />}
    </div>
  );
}

/** What an organization or personal account has used of its plan. */
export function PlanUsage({ plan: { limits, usage } }: { plan: PlanStatus }) {
  return (
    <div className="consumos">
      <Meter label="Contactos este mes" used={usage.contactsThisMonth} limit={limits.contactsPerMonth} />
      <Meter label="Mensajes hoy" used={usage.messagesToday} limit={limits.messagesPerDay} />
    </div>
  );
}
