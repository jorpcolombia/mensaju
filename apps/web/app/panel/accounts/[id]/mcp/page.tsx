"use client";

import Link from "next/link";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { McpGuide } from "../../../../../components/settings/McpGuide";
import { useT } from "../../../../../components/I18n";

export default function AccountMcpPage() {
  const t = useT();
  const { account } = useAccountSettings();
  return (
    <div className="docs">
      <McpGuide>
        {t.rich(
          "Entra a {0} de esta cuenta.",
          <Link href={`/panel/accounts/${account.id}/tokens`}>{t("Claves de API")}</Link>,
        )}
      </McpGuide>
    </div>
  );
}
