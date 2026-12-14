"use client";

import type { AccountAccessEntry, ListAccountAccessResponse } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { PermissionBoxes } from "../../../../../components/settings/PermissionBoxes";
import { ROLE_LABELS } from "../../../../../lib/labels";
import { useT } from "../../../../../components/I18n";

export default function AccountAccessPage() {
  const t = useT();
  const { account, path, call, run, fail } = useAccountSettings();
  const [access, setAccess] = useState<AccountAccessEntry[]>([]);
  const isOrg = account.ownerType === "organization";

  async function load() {
    setAccess((await call<ListAccountAccessResponse>(`${path}/access`)).entries);
  }
  useEffect(() => {
    if (isOrg) load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isOrg) return <p className="nota">{t("Tu cuenta personal es solo tuya: nadie más puede leerla ni usarla.")}</p>;

  return (
    <section>
      <h2>{t("Quién puede usar esta cuenta")}</h2>
      <p className="muted">
        {t("Quien administra la organización siempre tiene acceso. Un miembro sin permisos no ve la cuenta.")}
      </p>
      <ul className="lista">
        {access.map((e) => (
          <li key={e.userId}>
            <div className="crece">
              <strong>{e.displayName}</strong>
              <div className="muted">{t(ROLE_LABELS[e.orgRole])}</div>
            </div>
            {e.implicit ? (
              <span className="muted">{t("Acceso completo")}</span>
            ) : (
              <div>
                <PermissionBoxes
                  value={e.permissions}
                  onChange={(permissions) =>
                    void run(async () => {
                      await call(`${path}/access/${e.userId}`, "PUT", { permissions });
                      await load();
                    }, t("Permisos guardados."))
                  }
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
