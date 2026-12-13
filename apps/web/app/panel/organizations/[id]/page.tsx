"use client";

import { useAuth } from "@clerk/nextjs";
import type {
  ListAccountsResponse,
  ListOrganizationMembersResponse,
  MyAccount,
  Organization,
  OrganizationMember,
  OrgRole,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "../../../../components/Avatar";
import { VerificationCard } from "../../../../components/VerificationCard";
import { StatusBadge } from "../../../../components/StatusBadge";
import { apiFetch } from "../../../../lib/api";
import { friendlyError } from "../../../../lib/errors";
import { permissionsText, ROLE_LABELS } from "../../../../lib/labels";

export default function OrganizationPanelPage() {
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [role, setRole] = useState<OrgRole | null>(null);
  const [accounts, setAccounts] = useState<MyAccount[]>([]);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [newAccountName, setNewAccountName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("member");

  const isAdmin = role === "admin";

  function fail(err: unknown) {
    setMessage({ text: friendlyError(err), error: true });
  }

  async function load() {
    const token = await getToken();
    const org = await apiFetch<{ organization: Organization; role: OrgRole }>(
      `/organizations/${id}`,
      token,
    );
    setOrganization(org.organization);
    setRole(org.role);
    setName(org.organization.name);
    setDescription(org.organization.description ?? "");
    setWebsiteUrl(org.organization.websiteUrl ?? "");

    const { accounts } = await apiFetch<ListAccountsResponse>(`/organizations/${id}/accounts`, token);
    setAccounts(accounts);
    if (org.role === "admin") {
      const list = await apiFetch<ListOrganizationMembersResponse>(`/organizations/${id}/members`, token);
      setMembers(list.members);
    }
  }

  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function run(action: () => Promise<unknown>, ok: string) {
    setMessage(null);
    try {
      await action();
      await load();
      setMessage({ text: ok });
    } catch (err) {
      fail(err);
    }
  }

  const call = async (path: string, method: string, body?: unknown) =>
    apiFetch(path, await getToken(), { method, body: body ? JSON.stringify(body) : undefined });

  if (!organization) {
    return message?.error ? (
      <p className="alert" role="alert">
        {message.text}
      </p>
    ) : (
      <p className="muted">Cargando…</p>
    );
  }

  const adminCount = members.filter((m) => m.role === "admin").length;

  return (
    <main>
      <Link href="/panel">Volver a organizaciones y cuentas</Link>
      <div className="cabeza">
        <Avatar name={organization.name} />
        <h1>{organization.name}</h1>
        <div className="insignias">
          <StatusBadge status={organization.approvalStatus} />
          {role && <span className="badge">{ROLE_LABELS[role]}</span>}
        </div>
      </div>
      {message && (
        <p className={message.error ? "alert" : "ok"} role={message.error ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      {isAdmin ? (
        <VerificationCard
          subject="tu organización"
          status={organization.approvalStatus}
          requestedAt={organization.verificationRequestedAt}
          decisionNote={organization.decisionNote}
          canRequest
          onRequest={(note) =>
            run(
              () => call(`/organizations/${id}/verification`, "POST", note ? { note } : {}),
              "Solicitud enviada. Te avisaremos por correo cuando haya una decisión.",
            )
          }
        />
      ) : (
        organization.approvalStatus === "pending" && (
          <p className="nota">Mientras no esté verificada, puede enviar hasta 20 mensajes por hora.</p>
        )
      )}

      <section>
        <h2>Cuentas</h2>
        <p className="muted">
          {accounts.length > 0
            ? "Cada cuenta es un contacto distinto para tus clientes."
            : isAdmin
              ? "Crea la primera, por ejemplo Ventas o Soporte. Es el contacto que verán tus clientes."
              : "Todavía no tienes acceso a ninguna cuenta. Pídeselo a quien administra la organización."}
        </p>
        {accounts.length > 0 && (
          <ul className="lista">
            {accounts.map((a) => (
              <li key={a.id}>
                <Avatar name={a.name} url={a.avatarUrl} />
                <div className="crece">
                  <strong>{a.name}</strong>
                  <div className="muted">{a.description || permissionsText(a.permissions)}</div>
                </div>
                {a.canManage && (
                  <Link className="btn small" href={`/panel/accounts/${a.id}`} aria-label={`Administrar ${a.name}`}>
                    Administrar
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
                await call(`/organizations/${id}/accounts`, "POST", { name: newAccountName });
                setNewAccountName("");
              }, "Cuenta creada.");
            }}
          >
            <label className="field">
              <span>Nombre de la nueva cuenta</span>
              <input value={newAccountName} onChange={(e) => setNewAccountName(e.target.value)} />
            </label>
            <button className="btn primary" disabled={!newAccountName.trim()}>
              Crear cuenta
            </button>
          </form>
        )}
      </section>

      {isAdmin && (
        <>
          <section>
            <h2>Equipo</h2>
            <p className="muted">
              Quien administra controla todas las cuentas. Los miembros solo ven las cuentas a las que les des acceso.
            </p>
            <ul className="lista">
              {members.map((m) => {
                const lastAdmin = m.role === "admin" && adminCount === 1;
                return (
                  <li key={m.userId}>
                    <div className="crece">
                      <strong>{m.displayName}</strong>
                      {lastAdmin && <div className="muted">Es la única persona que administra</div>}
                    </div>
                    <label className="field corto">
                      <span className="visually-hidden">Rol de {m.displayName}</span>
                      <select
                        value={m.role}
                        disabled={lastAdmin}
                        onChange={(e) =>
                          void run(
                            () => call(`/organizations/${id}/members/${m.userId}`, "PATCH", { role: e.target.value }),
                            "Rol actualizado.",
                          )
                        }
                      >
                        <option value="admin">{ROLE_LABELS.admin}</option>
                        <option value="member">{ROLE_LABELS.member}</option>
                      </select>
                    </label>
                    <button
                      className="btn small danger"
                      disabled={lastAdmin}
                      aria-label={`Quitar a ${m.displayName}`}
                      onClick={() => {
                        if (window.confirm(`¿Quitar a ${m.displayName} de ${organization.name}?`)) {
                          void run(
                            () => call(`/organizations/${id}/members/${m.userId}`, "DELETE"),
                            `${m.displayName} ya no está en la organización.`,
                          );
                        }
                      }}
                    >
                      Quitar
                    </button>
                  </li>
                );
              })}
            </ul>

            <h3>Invitar a alguien</h3>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await call(`/organizations/${id}/members/invite`, "POST", {
                    email: inviteEmail.trim(),
                    role: inviteRole,
                  });
                  setInviteEmail("");
                }, "Invitación enviada. Vence en 7 días.");
              }}
            >
              <label className="field">
                <span>Correo</span>
                <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
              </label>
              <label className="field corto">
                <span>Rol</span>
                <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as OrgRole)}>
                  <option value="member">{ROLE_LABELS.member}</option>
                  <option value="admin">{ROLE_LABELS.admin}</option>
                </select>
              </label>
              <button className="btn primary" disabled={!inviteEmail.trim()}>
                Enviar invitación
              </button>
            </form>
          </section>

          <section>
            <h2>Perfil de la organización</h2>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void run(
                  () =>
                    call(`/organizations/${id}`, "PATCH", {
                      name,
                      description,
                      ...(websiteUrl.trim() ? { websiteUrl: websiteUrl.trim() } : {}),
                    }),
                  "Perfil guardado.",
                );
              }}
            >
              <label className="field">
                <span>Nombre</span>
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="field">
                <span>Descripción</span>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
              <label className="field">
                <span>Sitio web</span>
                <input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
                <small>Con https://, por ejemplo https://miempresa.com</small>
              </label>
              <div>
                <button className="btn primary" disabled={!name.trim()}>
                  Guardar perfil
                </button>
              </div>
            </form>
          </section>
        </>
      )}

      {!isAdmin && (
        <p className="salir">
          <button
            className="btn danger"
            onClick={() => {
              if (window.confirm(`¿Salir de ${organization.name}? Perderás el acceso a sus cuentas.`)) {
                void run(async () => {
                  const me = await apiFetch<{ user: { id: string } }>("/users/me", await getToken());
                  await call(`/organizations/${id}/members/${me.user.id}`, "DELETE");
                  window.location.href = "/panel";
                }, "Saliste de la organización.");
              }
            }}
          >
            Salir de la organización
          </button>
        </p>
      )}
    </main>
  );
}
