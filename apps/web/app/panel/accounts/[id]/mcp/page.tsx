"use client";

import Link from "next/link";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { McpGuide } from "../../../../../components/settings/McpGuide";

export default function AccountMcpPage() {
  const { account } = useAccountSettings();
  return (
    <div className="docs">
      <McpGuide>
        Entra a <Link href={`/panel/accounts/${account.id}/tokens`}>Claves de API</Link> de esta cuenta.
      </McpGuide>
    </div>
  );
}
