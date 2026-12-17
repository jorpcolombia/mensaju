"use client";

import { MAX_BUSINESS_HOURS, type AutoReplies, type AutoRepliesResponse, type BusinessHours } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { useT } from "../../../../../components/I18n";
import type { Text } from "../../../../../lib/i18n";

/** Monday first, as people read a week. */
const DAYS: [number, Text][] = [
  [1, "Lunes"],
  [2, "Martes"],
  [3, "Miércoles"],
  [4, "Jueves"],
  [5, "Viernes"],
  [6, "Sábado"],
  [0, "Domingo"],
];

function MessageSetting({
  title,
  hint,
  value,
  onChange,
}: {
  title: string;
  hint: string;
  value: { enabled: boolean; text: string };
  onChange: (value: { enabled: boolean; text: string }) => void;
}) {
  const t = useT();
  return (
    <fieldset className="respuesta-auto">
      <legend>
        <label className="opcion">
          <input type="checkbox" checked={value.enabled} onChange={(e) => onChange({ ...value, enabled: e.target.checked })} />
          <strong>{title}</strong>
        </label>
      </legend>
      <p className="muted">{hint}</p>
      <textarea
        rows={3}
        maxLength={1000}
        aria-label={t("Mensaje")}
        value={value.text}
        disabled={!value.enabled}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
      />
    </fieldset>
  );
}

export default function AccountAutoRepliesPage() {
  const t = useT();
  const { account, path, call, run, fail } = useAccountSettings();
  const [rules, setRules] = useState<AutoReplies | null>(null);

  useEffect(() => {
    call<AutoRepliesResponse>(`${path}/auto-replies`).then(setRules).catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!rules) return <p className="muted">{t("Cargando…")}</p>;

  const setHours = (hours: BusinessHours[]) => setRules({ ...rules, hours });
  const missingText =
    (rules.greeting.enabled && !rules.greeting.text.trim()) || (rules.away.enabled && !rules.away.text.trim());
  const badHours = rules.hours.some((h) => h.from >= h.to);

  return (
    <section>
      <h2>{t("Mensajes automáticos")}</h2>
      <p className="muted">
        {t(
          "La cuenta responde sola cuando un cliente escribe. Estos mensajes no cuentan en el plan y el cliente los ve como de la cuenta.",
        )}
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            setRules(await call<AutoRepliesResponse>(`${path}/auto-replies`, "PUT", rules));
          }, t("Mensajes automáticos guardados."));
        }}
      >
        <MessageSetting
          title={t("Mensaje de bienvenida")}
          hint={t("Para quien escribe por primera vez, o después de 14 días sin hablar.")}
          value={rules.greeting}
          onChange={(greeting) => setRules({ ...rules, greeting })}
        />
        <MessageSetting
          title={t("Mensaje de ausencia")}
          hint={t("Fuera del horario de atención, como mucho una vez cada 12 horas en cada conversación.")}
          value={rules.away}
          onChange={(away) => setRules({ ...rules, away })}
        />

        <h3>{t("Horario de atención")}</h3>
        <p className="muted">
          {t("En la zona horaria de la cuenta: {0}.", account.timeZone ?? "America/Bogota")}{" "}
          {rules.hours.length === 0 && t("Sin horario, el mensaje de ausencia sale siempre.")}
        </p>
        <ul className="horario">
          {DAYS.map(([day, name]) => {
            const ranges = rules.hours.map((h, i) => ({ h, i })).filter(({ h }) => h.day === day);
            return (
              <li key={day}>
                <span className="dia">{t(name)}</span>
                <div className="tramos">
                  {ranges.length === 0 && <span className="muted">{t("Cerrado")}</span>}
                  {ranges.map(({ h, i }) => (
                    <span key={i} className="tramo">
                      <input
                        type="time"
                        aria-label={t("Desde")}
                        value={h.from}
                        onChange={(e) => setHours(rules.hours.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)))}
                      />
                      –
                      <input
                        type="time"
                        aria-label={t("Hasta")}
                        value={h.to}
                        onChange={(e) => setHours(rules.hours.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))}
                      />
                      <button
                        type="button"
                        className="btn small"
                        aria-label={t("Quitar")}
                        onClick={() => setHours(rules.hours.filter((_, j) => j !== i))}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {rules.hours.length < MAX_BUSINESS_HOURS && (
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setHours([...rules.hours, { day, from: "08:00", to: "18:00" }])}
                    >
                      {ranges.length ? t("Otro horario") : t("Abrir")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {badHours && <p className="error-texto">{t("Cada horario debe terminar después de empezar.")}</p>}
        <div>
          <button className="btn primary" disabled={missingText || badHours}>
            {t("Guardar")}
          </button>
        </div>
      </form>
    </section>
  );
}
