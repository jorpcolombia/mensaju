"use client";

import { useAuth } from "@clerk/nextjs";
import type { MeResponse } from "@messages/shared-types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "../../components/Avatar";
import { apiFetch } from "../../lib/api";

export default function PanelHomePage() {
  const { getToken } = useAuth();
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [orgName, setOrgName] = useState("");
  const [personalName, setPersonalName] = useState("");

  async function load() {
    try {
      setMe(await apiFetch<MeResponse>("/users/me", await getToken()));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createOrganization() {
    setError(null);
    try {
      const { organization } = await apiFetch<{ organization: { id: string } }>(
        "/organizations",
        await getToken(),
        { method: "POST", body: JSON.stringify({ name: orgName }) },
      );
      router.push(`/panel/organizations/${organization.id}`);
    } catch (err) {
      setError((err as Error).message);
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
      router.push(`/panel/accounts/${account.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!me) return <p>{error ?? "Loading…"}</p>;

  const personal = me.accounts.find((a) => a.ownerType === "individual");
  // Accounts a member can use without belonging to the admin side of their organization.
  const orgAccounts = me.accounts.filter((a) => a.ownerType === "organization");

  return (
    <main>
      <h1>My panel</h1>
      <p className="muted">Signed in as {me.user.displayName}</p>
      {error && <p className="alert" role="alert">{error}</p>}

      <h2>Organizations</h2>
      {me.memberships.length === 0 && <p className="muted">You do not belong to any organization yet.</p>}
      {me.memberships.map(({ organization, role }) => (
        <div className="card" key={organization.id}>
          <Avatar name={organization.name} />
          <div>
            <Link href={`/panel/organizations/${organization.id}`}>
              <strong>{organization.name}</strong>
            </Link>{" "}
            <span className={`badge ${organization.approvalStatus}`}>{organization.approvalStatus}</span>{" "}
            <span className="badge">{role}</span>
          </div>
        </div>
      ))}
      <div className="row">
        <input
          placeholder="New organization name"
          value={orgName}
          onChange={(e) => setOrgName(e.target.value)}
        />
        <button disabled={!orgName.trim()} onClick={() => void createOrganization()}>
          Create organization
        </button>
      </div>

      <h2>Personal account</h2>
      {personal ? (
        <div className="card">
          <Avatar name={personal.name} url={personal.avatarUrl} />
          <Link href={`/panel/accounts/${personal.id}`}>
            <strong>{personal.name}</strong>
          </Link>
          <span className={`badge ${personal.approvalStatus}`}>{personal.approvalStatus}</span>
        </div>
      ) : (
        <>
          <p className="muted">
            A personal account belongs only to you; nobody else can access it.
          </p>
          <div className="row">
            <input
              placeholder="Account name"
              value={personalName}
              onChange={(e) => setPersonalName(e.target.value)}
            />
            <button disabled={!personalName.trim()} onClick={() => void createPersonalAccount()}>
              Create personal account
            </button>
          </div>
        </>
      )}

      <h2>Accounts I can use</h2>
      {orgAccounts.length === 0 && <p className="muted">None yet.</p>}
      {orgAccounts.map((a) => (
        <div className="card" key={a.id}>
          <Avatar name={a.name} url={a.avatarUrl} />
          <div>
            <strong>{a.name}</strong>
            <div className="muted">{a.permissions.join(", ")}</div>
          </div>
          <span className="spacer" />
          {a.canManage && <Link href={`/panel/accounts/${a.id}`}>Manage</Link>}
        </div>
      ))}
    </main>
  );
}
