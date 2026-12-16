import type { Label } from "@messages/shared-types";

/** A label as a small colored pill. */
export function LabelChip({ label }: { label: Pick<Label, "name" | "color"> }) {
  return (
    <span className="chip-etiqueta" data-color={label.color}>
      {label.name}
    </span>
  );
}
