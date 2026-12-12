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
import { apiFetch } from "../../../../lib/api";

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
    setMessage({ text: friendly(err), error: true });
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

  if (!organization) return <p className={message?.error ? "alert" : undefined}>{message?.text ?? "Loading…"}</p>;

  const adminCount = members.filter((m) => m.role === "admin").length;

  return (
    <main>
      <h1>{organization.name}</h1>
      <p className="muted">
        <span className={`badge ${organization.approvalStatus}`}>{organization.approvalStatus}</span>{" "}
        <span className="badge">you are {role}</span>
      </p>
      {message && (
        <p className={message.error ? "alert" : "ok"} role={message.error ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      {isAdmin ? (
        <VerificationCard
          subject="your organization"
          status={organization.approvalStatus}
          requestedAt={organization.verificationRequestedAt}
          decisionNote={organization.decisionNote}
          canRequest
          onRequest={(note) =>
            run(
              () => call(`/organizations/${id}/verification`, "POST", note ? { note } : {}),
              "Verification requested. We will email you when it is decided.",
            )
          }
        />
      ) : (
        <p className="muted">
          {organization.approvalStatus === "approved"
            ? "This organization is verified."
            : "This organization is not verified yet: it can send up to 20 messages per hour."}
        </p>
      )}

      <h2>Accounts</h2>
      {accounts.length === 0 && (
        <p className="muted">
          {isAdmin ? "No accounts yet. Create the first one below." : "You have not been given access to any account."}
        </p>
      )}
      {accounts.map((a) => (
        <div className="card" key={a.id}>
          <Avatar name={a.name} url={a.avatarUrl} />
          <div>
            <strong>{a.name}</strong>
            {a.description && <div className="muted">{a.description}</div>}
            <div className="muted">{a.permissions.join(", ")}</div>
          </div>
          <span className="spacer" />
          {a.canManage && <Link href={`/panel/accounts/${a.id}`}>Manage</Link>}
        </div>
      ))}
      {isAdmin && (
        <div className="row">
          <input
            placeholder="New account name"
            value={newAccountName}
            onChange={(e) => setNewAccountName(e.target.value)}
          />
          <button
            disabled={!newAccountName.trim()}
            onClick={() =>
              void run(async () => {
                await call(`/organizations/${id}/accounts`, "POST", { name: newAccountName });
                setNewAccountName("");
              }, "Account created.")
            }
          >
            Create account
          </button>
        </div>
      )}

      {isAdmin && (
        <>
          <h2>Organization profile</h2>
          <div className="stack">
            <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <textarea
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <input
              placeholder="Website URL"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
            />
            <div>
              <button
                disabled={!name.trim()}
                onClick={() =>
                  void run(
                    () =>
                      call(`/organizations/${id}`, "PATCH", {
                        name,
                        description,
                        ...(websiteUrl.trim() ? { websiteUrl: websiteUrl.trim() } : {}),
                      }),
                    "Profile saved.",
                  )
                }
              >
                Save profile
              </button>
            </div>
          </div>

          <h2>Members</h2>
          <p className="muted">
            Admins can manage every account of the organization. Other members only see the accounts
            an admin gives them access to — set that on each account&apos;s page.
          </p>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const lastAdmin = m.role === "admin" && adminCount === 1;
                return (
                  <tr key={m.userId}>
                    <td>{m.displayName}</td>
                    <td>
                      <select
                        value={m.role}
                        disabled={lastAdmin}
                        title={lastAdmin ? "An organization needs at least one admin" : undefined}
                        onChange={(e) =>
                          void run(
                            () => call(`/organizations/${id}/members/${m.userId}`, "PATCH", { role: e.target.value }),
                            "Role updated.",
                          )
                        }
                      >
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                      </select>
                    </td>
                    <td>
                      <button
                        disabled={lastAdmin}
                        onClick={() => {
                          if (window.confirm(`Remove ${m.displayName} from ${organization.name}?`)) {
                            void run(() => call(`/organizations/${id}/members/${m.userId}`, "DELETE"), "Member removed.");
                          }
                        }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <h3>Invite someone</h3>
          <div className="row">
            <input
              type="email"
              placeholder="email@example.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
            <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as OrgRole)}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button
              disabled={!inviteEmail.trim()}
              onClick={() =>
                void run(async () => {
                  await call(`/organizations/${id}/members/invite`, "POST", {
                    email: inviteEmail.trim(),
                    role: inviteRole,
                  });
                  setInviteEmail("");
                }, "Invite sent. It expires in 7 days.")
              }
            >
              Send invite
            </button>
          </div>
        </>
      )}

      {!isAdmin && (
        <p>
          <button
            onClick={() => {
              if (window.confirm(`Leave ${organization.name}?`)) {
                void run(async () => {
                  const me = await apiFetch<{ user: { id: string } }>("/users/me", await getToken());
                  await call(`/organizations/${id}/members/${me.user.id}`, "DELETE");
                  window.location.href = "/panel";
                }, "You left the organization.");
              }
            }}
          >
            Leave organization
          </button>
        </p>
      )}
    </main>
  );
}

function friendly(err: unknown): string {
  const text = String((err as Error).message ?? err);
  if (text.includes("last_admin")) return "An organization must keep at least one admin.";
  if (text.includes("already_requested")) return "A verification request is already waiting for review.";
  if (text.includes("already_approved")) return "This organization is already verified.";
  if (text.includes("suspended")) return "This organization is suspended. Contact support to be reinstated.";
  if (text.includes("403")) return "You do not have permission to do that.";
  return text;
}
