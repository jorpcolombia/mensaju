"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "../../components/Avatar";
import { StatusBadge } from "../../components/StatusBadge";
import { apiFetch } from "../../lib/api";
import { friendlyError } from "../../lib/errors";
import { useMe } from "../../lib/me";
import { permissionsText, ROLE_LABELS } from "../../lib/labels";

export default function PanelHomePage() {
  const { getToken } = useAuth();
  const router = useRouter();
  const { me, error: loadError, reload } = useMe();
  const [error, setError] = useState<string | null>(null);
  const [orgName, setOrgName] = useState("");
  const [personalName, setPersonalName] = useState("");

  async function createOrganization() {
    setError(null);
    try {
      const { organization } = await apiFetch<{ organization: { id: string } }>(
        "/organizations",
        await getToken(),
        { method: "POST", body: JSON.stringify({ name: orgName }) },
      );
      void reload();
      router.push(`/panel/organizations/${organization.id}`);
    } catch (err) {
      setError(friendlyError(err, "No pudimos crear la organización. Inténtalo de nuevo."));
    }
  }

  async function createPersonalAccount() {
    setError(null);
    try {
      const { account } = await apiFetch<{ account: { id: string } }>(
        "/accounts/individual",
        await getToken(),
        { method: "POST", body: JSON.stringify({ name: personalName }) },
      );
      void reload();
      router.push(`/panel/accounts/${account.id}`);
    } catch (err) {
      setError(friendlyError(err, "No pudimos crear la cuenta. Inténtalo de nuevo."));
    }
  }

  if (!me) {
    return loadError ? (
      <p className="alert" role="alert">
        {friendlyError(loadError, "No pudimos cargar tus organizaciones. Recarga la página.")}
      </p>
    ) : (
      <p className="muted">Cargando…</p>
    );
  }

  const personal = me.accounts.find((a) => a.ownerType === "individual");
  // Accounts a member can use without belonging to the admin side of their organization.
  const orgAccounts = me.accounts.filter((a) => a.ownerType === "organization");

  return (
    <main>
      <h1>Organizaciones y cuentas</h1>
      <p className="muted">Entraste como {me.user.displayName}</p>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <section>
        <h2>Tus organizaciones</h2>
        {me.memberships.length === 0 && (
          <p className="muted">Aún no perteneces a ninguna. Crea la tuya o pide que te inviten por correo.</p>
        )}
        {me.memberships.length > 0 && (
          <ul className="lista">
            {me.memberships.map(({ organization, role }) => (
              <li key={organization.id}>
                <Avatar name={organization.name} url={organization.avatarUrl} />
                <div className="crece">
                  <strong>{organization.name}</strong>
                  <div className="muted">{ROLE_LABELS[role]}</div>
                </div>
                <StatusBadge status={organization.approvalStatus} />
                <Link className="btn small" href={`/panel/organizations/${organization.id}`} aria-label={`Configuración de la organización ${organization.name}`}>
                  Configuración
                </Link>
              </li>
            ))}
          </ul>
        )}
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            void createOrganization();
          }}
        >
          <label className="field">
            <span>Nombre de la nueva organización</span>
            <input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
          </label>
          <button className="btn primary" disabled={!orgName.trim()}>
            Crear organización
          </button>
        </form>
      </section>

      {orgAccounts.length > 0 && (
        <section>
          <h2>Cuentas que puedes usar</h2>
          <ul className="lista">
            {orgAccounts.map((a) => (
              <li key={a.id}>
                <Avatar name={a.name} url={a.avatarUrl} />
                <div className="crece">
                  <strong>{a.name}</strong>
                  <div className="muted">{permissionsText(a.permissions)}</div>
                </div>
                {a.canManage && (
                  <Link className="btn small" href={`/panel/accounts/${a.id}`} aria-label={`Configuración de la cuenta ${a.name}`}>
                    Configuración
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Cuenta personal</h2>
        <p className="muted">Es solo tuya: nadie más puede leerla ni usarla.</p>
        {personal ? (
          <ul className="lista">
            <li>
              <Avatar name={personal.name} url={personal.avatarUrl} />
              <div className="crece">
                <strong>{personal.name}</strong>
              </div>
              <StatusBadge status={personal.approvalStatus} />
              <Link className="btn small" href={`/panel/accounts/${personal.id}`} aria-label={`Configuración de la cuenta ${personal.name}`}>
                Configuración
              </Link>
            </li>
          </ul>
        ) : (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              void createPersonalAccount();
            }}
          >
            <label className="field">
              <span>Nombre que verán tus clientes</span>
              <input value={personalName} onChange={(e) => setPersonalName(e.target.value)} />
            </label>
            <button className="btn" disabled={!personalName.trim()}>
              Crear cuenta personal
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
