"use client";

import type { PlanResponse, PlanStatus } from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PLAN_LABELS } from "../../lib/plans";
import { PlanUsage } from "../PlanUsage";
import type { SettingsActions } from "./SettingsShell";
import { useT } from "../I18n";

/** The plan of an organization or a personal account, and what it has used. */
export function PlanSection({ path, call, fail }: { path: string } & Pick<SettingsActions, "call" | "fail">) {
  const t = useT();
  const [plan, setPlan] = useState<PlanStatus | null>(null);
  useEffect(() => {
    call<PlanResponse>(`${path}/plan`)
      .then((res) => setPlan(res.plan))
      .catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  if (!plan) return <p className="muted">{t("Cargando…")}</p>;
  return (
    <section>
      <h2>{t("Plan {0}", t(PLAN_LABELS[plan.plan]))}</h2>
      <p>
        {t("Un contacto es cada cliente distinto al que le escribes en el mes. Los mensajes que recibes no cuentan.")}
      </p>
      <PlanUsage plan={plan} />
      <p className="muted">
        {t("Los mensajes se renuevan a la medianoche y los contactos el primer día del mes, hora de Colombia.")}
      </p>
      {plan.plan !== "enterprise" && (
        <p style={{ marginTop: 16 }}>
          <Link className="btn primary" href="/pricing">
            {t("Ver otros planes")}
          </Link>
        </p>
      )}
    </section>
  );
}
