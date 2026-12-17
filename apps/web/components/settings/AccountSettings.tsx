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
import { useT } from "../I18n";

const AccountContext = createContext<(SettingsActions & { account: MyAccount; path: string }) | null>(null);

/** The account being configured. Only for the pages under /panel/accounts/[id]. */
export function useAccountSettings() {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccountSettings outside AccountSettings");
  return value;
}

export function AccountSettings({ children }: { children: ReactNode }) {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const path = `/accounts/${id}`;
  const {
    data: account,
    message,
    ...actions
  } = useSettings(async (token) => (await apiFetch<GetAccountResponse>(path, token)).account);
  if (!account) return <SettingsPending message={message} />;

  const isOrg = account.ownerType === "organization";
  const header = (
    <>
      <Link href={isOrg ? `/panel/organizations/${account.organizationId}` : "/panel"}>
        {isOrg ? t("Volver a la organización") : t("Volver a cuentas")}
      </Link>
      <div className="cabeza">
        <Avatar name={account.name} url={account.avatarUrl} />
        <h1>{account.name}</h1>
        <div className="insignias">
          <StatusBadge status={account.approvalStatus} />
          <span className="badge">{isOrg ? t("De una organización") : t("Personal")}</span>
        </div>
      </div>
    </>
  );

  if (!account.canManage) {
    return (
      <main>
        {header}
        <p className="nota">
          {t(
            "Puedes usar esta cuenta ({0}), pero solo quien administra la organización puede cambiarla.",
            permissionsText(t, account.permissions).toLowerCase(),
          )}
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
        { href: base, label: t("Perfil") },
        { href: `${base}/link`, label: t("Enlace") },
        { href: `${base}/verification`, label: t("Verificación") },
        isOrg ? { href: `${base}/access`, label: t("Quién la usa") } : { href: `${base}/plan`, label: t("Plan") },
        { href: `${base}/auto-replies`, label: t("Mensajes automáticos") },
        { href: `${base}/quick-replies`, label: t("Respuestas rápidas") },
        { href: `${base}/labels`, label: t("Etiquetas") },
        { href: `${base}/tokens`, label: t("Claves de API") },
        { href: `${base}/webhooks`, label: t("Webhooks") },
        { href: `${base}/mcp`, label: t("IA y MCP") },
      ]}
    >
      <AccountContext.Provider value={{ account, path, ...actions }}>{children}</AccountContext.Provider>
    </SettingsShell>
  );
}
