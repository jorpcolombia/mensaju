"use client";

import type { Organization, OrgRole } from "@messages/shared-types";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import { apiFetch } from "../../lib/api";
import { ROLE_LABELS } from "../../lib/labels";
import { Avatar } from "../Avatar";
import { StatusBadge } from "../StatusBadge";
import { SettingsPending, SettingsShell, useSettings, type SettingsActions } from "./SettingsShell";

const OrganizationContext = createContext<
  (SettingsActions & { organization: Organization; isAdmin: boolean; path: string }) | null
>(null);

/** The organization being configured. Only for the pages under /panel/organizations/[id]. */
export function useOrganizationSettings() {
  const value = useContext(OrganizationContext);
  if (!value) throw new Error("useOrganizationSettings outside OrganizationSettings");
  return value;
}

export function OrganizationSettings({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const path = `/organizations/${id}`;
  const { data, message, ...actions } = useSettings((token) =>
    apiFetch<{ organization: Organization; role: OrgRole }>(path, token),
  );
  if (!data) return <SettingsPending message={message} />;

  const { organization, role } = data;
  const isAdmin = role === "admin";
  const base = `/panel/organizations/${id}`;
  return (
    <SettingsShell
      header={
        <>
          <Link href="/panel">Volver a cuentas</Link>
          <div className="cabeza">
            <Avatar name={organization.name} url={organization.avatarUrl} />
            <h1>{organization.name}</h1>
            <div className="insignias">
              <StatusBadge status={organization.approvalStatus} />
              <span className="badge">{ROLE_LABELS[role]}</span>
            </div>
          </div>
        </>
      }
      message={message}
      sections={[
        { href: base, label: "Cuentas" },
        ...(isAdmin
          ? [
              { href: `${base}/team`, label: "Equipo" },
              { href: `${base}/profile`, label: "Perfil" },
              { href: `${base}/stickers`, label: "Stickers" },
              { href: `${base}/verification`, label: "Verificación" },
              { href: `${base}/plan`, label: "Plan" },
              { href: `${base}/api`, label: "Documentación de la API" },
            ]
          : []),
      ]}
    >
      <OrganizationContext.Provider value={{ organization, isAdmin, path, ...actions }}>
        {isAdmin || pathname === base ? (
          children
        ) : (
          <p className="nota">Solo quien administra la organización puede ver esta sección.</p>
        )}
      </OrganizationContext.Provider>
    </SettingsShell>
  );
}
