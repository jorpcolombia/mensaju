"use client";

import {
  LABEL_COLORS,
  MAX_LABELS,
  type Label,
  type LabelColor,
  type LabelResponse,
  type ListLabelsResponse,
} from "@messages/shared-types";
import { useEffect, useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { useT } from "../../../../../components/I18n";
import { LabelChip } from "../../../../../components/LabelChip";
import type { Text } from "../../../../../lib/i18n";

const COLOR_NAMES: Record<LabelColor, Text> = {
  gray: "Gris",
  red: "Rojo",
  orange: "Naranja",
  yellow: "Amarillo",
  green: "Verde",
  blue: "Azul",
  purple: "Morado",
  pink: "Rosado",
};

function ColorPicker({ value, onChange }: { value: LabelColor; onChange: (color: LabelColor) => void }) {
  const t = useT();
  return (
    <div className="colores" role="radiogroup" aria-label={t("Color")}>
      {LABEL_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={t(COLOR_NAMES[color])}
          title={t(COLOR_NAMES[color])}
          className="color"
          data-color={color}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}

export default function AccountLabelsPage() {
  const t = useT();
  const { account, call, run, fail } = useAccountSettings();
  const [labels, setLabels] = useState<Label[]>([]);
  const [name, setName] = useState("");
  const [color, setColor] = useState<LabelColor>("green");

  async function load() {
    setLabels((await call<ListLabelsResponse>(`/labels?accountId=${account.id}`)).labels);
  }
  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (label: Label, patch: Partial<Pick<Label, "name" | "color">>) =>
    run(async () => {
      await call<LabelResponse>(`/labels/${label.id}`, "PATCH", patch);
      await load();
    }, t("Etiqueta guardada."));

  return (
    <section>
      <h2>{t("Etiquetas")}</h2>
      <p className="muted">
        {t(
          "Ordena las conversaciones con etiquetas como «Pago pendiente» o «Nuevo cliente», y filtra la bandeja por ellas. El cliente nunca las ve.",
        )}
      </p>

      {labels.length === 0 && <p className="muted">{t("Todavía no hay etiquetas.")}</p>}
      <ul className="lista-etiquetas">
        {labels.map((label) => (
          <li key={label.id}>
            <LabelChip label={label} />
            <ColorPicker value={label.color} onChange={(next) => void change(label, { color: next })} />
            <div className="row">
              <button
                className="btn small"
                onClick={() => {
                  const next = window.prompt(t("Nuevo nombre de la etiqueta"), label.name)?.trim();
                  if (next && next !== label.name) void change(label, { name: next.slice(0, 40) });
                }}
              >
                {t("Renombrar")}
              </button>
              <button
                className="btn small danger"
                onClick={() => {
                  if (!window.confirm(t("¿Eliminar la etiqueta {0}? Se quitará de todas las conversaciones.", label.name)))
                    return;
                  void run(async () => {
                    await call(`/labels/${label.id}`, "DELETE");
                    await load();
                  }, t("Etiqueta eliminada."));
                }}
              >
                {t("Eliminar")}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {labels.length < MAX_LABELS && (
        <>
          <h3>{t("Nueva etiqueta")}</h3>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await call<LabelResponse>("/labels", "POST", { accountId: account.id, name: name.trim(), color });
                setName("");
                await load();
              }, t("Etiqueta agregada."));
            }}
          >
            <label className="field">
              <span>{t("Nombre")}</span>
              <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            </label>
            <ColorPicker value={color} onChange={setColor} />
            <div>
              <button className="btn primary" disabled={!name.trim()}>
                {t("Agregar etiqueta")}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
