"use client";

import { useAuth } from "@clerk/nextjs";
import type { Organization } from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "../../../lib/api";

type Filter = "requested" | "all" | Organization["approvalStatus"];

export default function OrganizationsQueuePage() {
  const { getToken } = useAuth();
  const [filter, setFilter] = useState<Filter>("requested");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const token = await getToken();
    const query = filter === "all" ? "" : filter === "requested" ? "?requested=true" : `?status=${filter}`;
    try {
      const { organizations } = await apiFetch<{ organizations: Organization[] }>(
        `/admin/organizations${query}`,
        token,
      );
      setOrganizations(organizations);
      setError(null);
    } catch (err) {
      setError(
        String(err).includes(" 403 ") ? "Your account is not an admin." : "Could not load organizations.",
      );
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  return (
    <main>
      <p>
        <Link href="/admin">← Admin</Link>
      </p>
      <h1>Organizations</h1>
      {error && <p className="alert" role="alert">{error}</p>}
      <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
        <option value="requested">Verification requested</option>
        <option value="all">All</option>
        <option value="pending">Pending (any)</option>
        <option value="approved">Approved</option>
        <option value="rejected">Rejected</option>
        <option value="suspended">Suspended</option>
      </select>
      {organizations.length === 0 && !error && <p className="muted">Nothing here.</p>}
      <table>
        <tbody>
          {organizations.map((o) => (
            <tr key={o.id}>
              <td>
                <Link href={`/admin/organizations/${o.id}`}>{o.name}</Link>
              </td>
              <td>
                <span className={`badge ${o.approvalStatus}`}>{o.approvalStatus}</span>{" "}
                {o.verificationRequestedAt && <span className="badge">requested</span>}
              </td>
              <td className="muted">
                {o.verificationRequestedAt
                  ? `asked ${new Date(o.verificationRequestedAt).toLocaleDateString()}`
                  : `created ${new Date(o.createdAt).toLocaleDateString()}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
