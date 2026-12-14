"use client";

import type { GetAccountResponse, MyAccount } from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import { apiFetch } from "../../lib/api";
import { permissionsText } from "../../lib/labels";
import { Avatar } from "../Avatar";
import { StatusBadge } from "../StatusBadge";
import { SettingsPending, SettingsShell, useSettings, type SettingsActions } from "./SettingsShell";

const AccountContext = createContext<(SettingsActions & { account: MyAccount; path: string }) | null>(null);

/** The account being configured. Only for the pages under /panel/accounts/[id]. */
export function useAccountSettings() {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccountSettings outside AccountSettings");
  return value;
}

export function AccountSettings({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const path = `/accounts/${id}`;
  const { data: account, message, ...actions } = useSettings(
    async (token) => (await apiFetch<GetAccountResponse>(path, token)).account,
  );
  if (!account) return <SettingsPending message={message} />;

  const isOrg = account.ownerType === "organization";
  const header = (
    <>
      <Link href={isOrg ? `/panel/organizations/${account.organizationId}` : "/panel"}>
        {isOrg ? "Volver a la organización" : "Volver a cuentas"}
      </Link>
      <div className="cabeza">
        <Avatar name={account.name} url={account.avatarUrl} />
        <h1>{account.name}</h1>
        <div className="insignias">
          <StatusBadge status={account.approvalStatus} />
          <span className="badge">{isOrg ? "De una organización" : "Personal"}</span>
        </div>
      </div>
    </>
  );

  if (!account.canManage) {
    return (
      <main>
        {header}
        <p className="nota">
          Puedes usar esta cuenta ({permissionsText(account.permissions).toLowerCase()}), pero solo quien administra la
          organización puede cambiarla.
        </p>
      </main>
    );
  }

  const base = `/panel/accounts/${id}`;
  return (
    <SettingsShell
      header={header}
      message={message}
      sections={[
        { href: base, label: "Perfil" },
        { href: `${base}/link`, label: "Enlace" },
        { href: `${base}/verification`, label: "Verificación" },
        isOrg ? { href: `${base}/access`, label: "Quién la usa" } : { href: `${base}/plan`, label: "Plan" },
        { href: `${base}/tokens`, label: "Claves de API" },
        { href: `${base}/mcp`, label: "IA y MCP" },
      ]}
    >
      <AccountContext.Provider value={{ account, path, ...actions }}>{children}</AccountContext.Provider>
    </SettingsShell>
  );
}
