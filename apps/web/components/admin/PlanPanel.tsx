"use client";

import { useAuth } from "@clerk/nextjs";
import {
  MAX_BROADCAST_MEMBERS,
  PLANS,
  type Plan,
  type PlanResponse,
  type PlanStatus,
  type SetPlanRequest,
} from "@messages/shared-types";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "../../lib/api";
import { friendlyError } from "../../lib/errors";
import { formatNumber, PLAN_LABELS } from "../../lib/plans";
import { PlanUsage } from "../PlanUsage";
import { useT } from "../I18n";

/** Where a platform admin chooses the plan of an organization or a personal account. */
export function PlanPanel({ basePath, onChanged }: { basePath: string; onChanged: () => Promise<void> }) {
  const t = useT();
  const { getToken } = useAuth();
  const [current, setCurrent] = useState<PlanStatus | null>(null);
  const [plan, setPlan] = useState<Plan>("free");
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  function show(status: PlanStatus) {
    setCurrent(status);
    setPlan(status.plan);
  }

  useEffect(() => {
    void (async () => {
      try {
        show((await apiFetch<PlanResponse>(`${basePath}/plan`, await getToken())).plan);
      } catch (err) {
        setMessage({ text: friendlyError(t, err), error: true });
      }
    })();
  }, [t, basePath, getToken]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const limit = (name: string) => Number(fields.get(name)) || undefined;
    const body: SetPlanRequest = { plan };
    if (plan === "enterprise") {
      body.limits = {
        contactsPerMonth: limit("contactsPerMonth"),
        messagesPerDay: limit("messagesPerDay"),
        broadcastMembers: limit("broadcastMembers"),
      };
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await apiFetch<PlanResponse>(`${basePath}/plan`, await getToken(), {
        method: "PUT",
        body: JSON.stringify(body),
      });
      show(res.plan);
      await onChanged();
      setMessage({ text: t("Plan {0} guardado.", t(PLAN_LABELS[plan])) });
    } catch (err) {
      setMessage({ text: friendlyError(t, err), error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h2>{t("Plan")}</h2>
      {current && (
        <>
          <PlanUsage plan={current} />
          <form className="stack" onSubmit={(e) => void save(e)}>
            <label className="field">
              <span>{t("Plan asignado")}</span>
              <select value={plan} onChange={(e) => setPlan(e.target.value as Plan)}>
                {PLANS.map((p) => (
                  <option key={p} value={p}>
                    {t(PLAN_LABELS[p])}
                  </option>
                ))}
              </select>
            </label>
            {plan === "enterprise" && (
              <div className="row">
                {(
                  [
                    ["contactsPerMonth", t("Contactos al mes"), 1_000_000_000, t("Vacío, sin límite.")],
                    ["messagesPerDay", t("Mensajes por día"), 1_000_000_000, t("Vacío, sin límite.")],
                    [
                      "broadcastMembers",
                      t("Personas por lista de difusión"),
                      MAX_BROADCAST_MEMBERS,
                      t("Vacío, {0}.", formatNumber(t, MAX_BROADCAST_MEMBERS)),
                    ],
                  ] as const
                ).map(([name, label, max, hint]) => (
                  <label className="field" key={name}>
                    <span>{label}</span>
                    <input
                      name={name}
                      type="number"
                      min={1}
                      max={max}
                      defaultValue={current.plan === "enterprise" ? current.limits[name] : undefined}
                    />
                    <small>{hint}</small>
                  </label>
                ))}
              </div>
            )}
            <div>
              <button className="btn primary" disabled={busy}>
                {t("Guardar plan")}
              </button>
            </div>
          </form>
        </>
      )}
      {message && (
        <p
          className={message.error ? "alert" : "ok"}
          role={message.error ? "alert" : "status"}
          style={{ marginTop: 16 }}
        >
          {message.text}
        </p>
      )}
    </section>
  );
}
