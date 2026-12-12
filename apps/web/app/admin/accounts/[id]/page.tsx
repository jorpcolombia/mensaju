"use client";

import { useAuth } from "@clerk/nextjs";
import type { Account } from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "../../../../components/Avatar";
import { ApprovalPanel } from "../../../../components/admin/ApprovalPanel";
import { apiFetch } from "../../../../lib/api";

export default function AdminAccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const { account } = await apiFetch<{ account: Account }>(`/admin/accounts/${id}`, await getToken());
    setAccount(account);
  }, [getToken, id]);

  useEffect(() => {
    refresh().catch((err) => setError(String(err)));
  }, [refresh]);

  if (!account) return <main>{error ?? "Loading…"}</main>;

  return (
    <main>
      <p>
        <Link href="/admin/accounts">← Personal accounts</Link>
      </p>
      <div className="row">
        <Avatar name={account.name} url={account.avatarUrl} large />
        <div>
          <h1 style={{ margin: 0 }}>{account.name}</h1>
          <div className="muted">Owner: {account.ownerName ?? account.ownerUserId}</div>
        </div>
      </div>
      {account.description && <p>{account.description}</p>}

      <ApprovalPanel
        basePath={`/admin/accounts/${id}`}
        status={account.approvalStatus}
        requestedAt={account.verificationRequestedAt}
        requestNote={account.verificationNote}
        decisionNote={account.decisionNote}
        onDecided={refresh}
      />
    </main>
  );
}
