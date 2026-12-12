"use client";

import { useAuth } from "@clerk/nextjs";
import type { Account, ListAdminAccountsResponse, Organization } from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApprovalPanel } from "../../../../components/admin/ApprovalPanel";
import { apiFetch } from "../../../../lib/api";

export default function OrganizationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const token = await getToken();
    const [{ organization }, { accounts }] = await Promise.all([
      apiFetch<{ organization: Organization }>(`/admin/organizations/${id}`, token),
      apiFetch<ListAdminAccountsResponse>(`/admin/organizations/${id}/accounts`, token),
    ]);
    setOrganization(organization);
    setAccounts(accounts);
  }, [getToken, id]);

  useEffect(() => {
    refresh().catch((err) => setError(String(err)));
  }, [refresh]);

  if (!organization) return <main>{error ?? "Loading…"}</main>;

  return (
    <main>
      <p>
        <Link href="/admin/organizations">← Organizations</Link>
      </p>
      <h1>{organization.name}</h1>
      {organization.description && <p>{organization.description}</p>}
      {organization.websiteUrl && (
        <p>
          <a href={organization.websiteUrl} target="_blank" rel="noopener noreferrer">
            {organization.websiteUrl}
          </a>
        </p>
      )}

      <ApprovalPanel
        basePath={`/admin/organizations/${id}`}
        status={organization.approvalStatus}
        requestedAt={organization.verificationRequestedAt}
        requestNote={organization.verificationNote}
        decisionNote={organization.decisionNote}
        onDecided={refresh}
      />

      <h2>Accounts covered by this verification</h2>
      {accounts.length === 0 && <p className="muted">No accounts yet.</p>}
      <ul>
        {accounts.map((a) => (
          <li key={a.id}>
            <strong>{a.name}</strong>
            {a.description ? ` — ${a.description}` : ""}
          </li>
        ))}
      </ul>
    </main>
  );
}
