"use client";

import { useAuth } from "@clerk/nextjs";
import type { Account, ListAdminAccountsResponse } from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "../../../lib/api";

type Filter = "requested" | "all" | Account["approvalStatus"];

export default function AccountsQueuePage() {
  const { getToken } = useAuth();
  const [filter, setFilter] = useState<Filter>("requested");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const query = filter === "all" ? "" : filter === "requested" ? "?requested=true" : `?status=${filter}`;
      try {
        const res = await apiFetch<ListAdminAccountsResponse>(`/admin/accounts${query}`, await getToken());
        setAccounts(res.accounts);
        setError(null);
      } catch (err) {
        setError(String(err).includes(" 403 ") ? "Your account is not an admin." : "Could not load accounts.");
      }
    })();
  }, [filter, getToken]);

  return (
    <main>
      <p>
        <Link href="/admin">← Admin</Link>
      </p>
      <h1>Personal accounts</h1>
      <p className="muted">
        Accounts of organizations are verified through their organization — see{" "}
        <Link href="/admin/organizations">Organizations</Link>.
      </p>
      {error && <p className="alert" role="alert">{error}</p>}
      <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
        <option value="requested">Verification requested</option>
        <option value="all">All</option>
        <option value="pending">Pending (any)</option>
        <option value="approved">Approved</option>
        <option value="rejected">Rejected</option>
        <option value="suspended">Suspended</option>
      </select>
      {accounts.length === 0 && !error && <p className="muted">Nothing here.</p>}
      <table>
        <tbody>
          {accounts.map((a) => (
            <tr key={a.id}>
              <td>
                <Link href={`/admin/accounts/${a.id}`}>{a.name}</Link>
                <div className="muted">{a.ownerName}</div>
              </td>
              <td>
                <span className={`badge ${a.approvalStatus}`}>{a.approvalStatus}</span>{" "}
                {a.verificationRequestedAt && <span className="badge">requested</span>}
              </td>
              <td className="muted">
                {a.verificationRequestedAt
                  ? `asked ${new Date(a.verificationRequestedAt).toLocaleDateString()}`
                  : `created ${new Date(a.createdAt).toLocaleDateString()}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
