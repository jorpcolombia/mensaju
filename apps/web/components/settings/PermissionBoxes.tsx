import { ACCOUNT_PERMISSIONS, API_TOKEN_SCOPES, type AccountPermission, type ApiTokenScope } from "@messages/shared-types";
import { SCOPE_LABELS } from "../../lib/labels";
import { useT } from "../I18n";

/** A checkbox per permission; with `tokenScopes`, also those only API tokens have. */
export function PermissionBoxes<P extends AccountPermission | ApiTokenScope>({
  value,
  onChange,
  disabled,
  tokenScopes,
}: {
  value: P[];
  onChange: (next: P[]) => void;
  disabled?: boolean;
  tokenScopes?: boolean;
}) {
  const t = useT();
  const options = (tokenScopes ? API_TOKEN_SCOPES : ACCOUNT_PERMISSIONS) as unknown as readonly P[];
  return (
    <>
      {options.map((p) => (
        <label className="check" key={p}>
          <input
            type="checkbox"
            disabled={disabled}
            checked={value.includes(p)}
            onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))}
          />
          {t(SCOPE_LABELS[p])}
        </label>
      ))}
    </>
  );
}
