"use client";

import type { ListOrganizationMembersResponse, OrganizationMember, OrgRole } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";
import { ROLE_LABELS } from "../../../../../lib/labels";

export default function OrganizationTeamPage() {
  const { organization, path, call, run, fail } = useOrganizationSettings();
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("member");
  const adminCount = members.filter((m) => m.role === "admin").length;

  async function load() {
    setMembers((await call<ListOrganizationMembersResponse>(`${path}/members`)).members);
  }
  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (member: string, method: string, ok: string, body?: unknown) =>
    run(async () => {
      await call(`${path}${member}`, method, body);
      // Someone who demoted or removed themselves can no longer read this list.
      await load().catch(() => {});
    }, ok);

  return (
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
                    void change(`/members/${m.userId}`, "PATCH", "Rol actualizado.", { role: e.target.value })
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
                    void change(
                      `/members/${m.userId}`,
                      "DELETE",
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
            await call(`${path}/members/invite`, "POST", {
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
  );
}
