import { ACCOUNT_PERMISSIONS, type AccountPermission } from "@messages/shared-types";
import { PERMISSION_LABELS } from "../../lib/labels";

/** A checkbox per permission. */
export function PermissionBoxes({
  value,
  onChange,
  disabled,
}: {
  value: AccountPermission[];
  onChange: (next: AccountPermission[]) => void;
  disabled?: boolean;
}) {
  return (
    <>
      {ACCOUNT_PERMISSIONS.map((p) => (
        <label className="check" key={p}>
          <input
            type="checkbox"
            disabled={disabled}
            checked={value.includes(p)}
            onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))}
          />
          {PERMISSION_LABELS[p]}
        </label>
      ))}
    </>
  );
}
