"use client";

import type { ListAccountsResponse, MyAccount } from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "../../../../components/Avatar";
import { useOrganizationSettings } from "../../../../components/settings/OrganizationSettings";
import { permissionsText } from "../../../../lib/labels";
import { useT } from "../../../../components/I18n";

import { ScopeLink } from "../../../../components/ScopeLink";

export default function OrganizationAccountsPage() {
  const t = useT();
  const { organization, isAdmin, path, call, run, fail } = useOrganizationSettings();
  const [accounts, setAccounts] = useState<MyAccount[]>([]);
  const [newAccountName, setNewAccountName] = useState("");

  async function load() {
    setAccounts((await call<ListAccountsResponse>(`${path}/accounts`)).accounts);
  }
  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {!isAdmin && organization.approvalStatus === "pending" && (
        <p className="nota">{t("Mientras no esté verificada, puede enviar hasta 20 mensajes por hora.")}</p>
      )}
      <section>
        <h2>{t("Cuentas")}</h2>
        <p className="muted">
          {accounts.length > 0
            ? t("Cada cuenta es un contacto distinto para tus clientes.")
            : isAdmin
              ? t("Crea la primera, por ejemplo Ventas o Soporte. Es el contacto que verán tus clientes.")
              : t("Todavía no tienes acceso a ninguna cuenta. Pídeselo a quien administra la organización.")}
        </p>
        {accounts.length > 0 && (
          <ul className="lista">
            {accounts.map((a) => (
              <li key={a.id}>
                <Avatar name={a.name} url={a.avatarUrl} />
                <div className="crece">
                  <strong>{a.name}</strong>
                  <div className="muted">{a.description || permissionsText(t, a.permissions)}</div>
                </div>
                <ScopeLink scope={{ type: "account", id: a.id }} name={a.name} />
                {a.canManage && (
                  <Link
                    className="btn small"
                    href={`/panel/accounts/${a.id}`}
                    aria-label={t("Configuración de la cuenta {0}", a.name)}
                  >
                    {t("Configuración")}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
        {isAdmin && (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await call(`${path}/accounts`, "POST", { name: newAccountName });
                setNewAccountName("");
                await load();
              }, t("Cuenta creada."));
            }}
          >
            <label className="field">
              <span>{t("Nombre de la nueva cuenta")}</span>
              <input value={newAccountName} onChange={(e) => setNewAccountName(e.target.value)} />
            </label>
            <button className="btn primary" disabled={!newAccountName.trim()}>
              {t("Crear cuenta")}
            </button>
          </form>
        )}
      </section>
      {!isAdmin && (
        <p className="salir">
          <button
            className="btn danger"
            onClick={() => {
              if (window.confirm(t("¿Salir de {0}? Perderás el acceso a sus cuentas.", organization.name))) {
                void run(async () => {
                  const me = await call<{ user: { id: string } }>("/users/me");
                  await call(`${path}/members/${me.user.id}`, "DELETE");
                  window.location.href = "/panel";
                }, t("Saliste de la organización."));
              }
            }}
          >
            {t("Salir de la organización")}
          </button>
        </p>
      )}
    </>
  );
}
