"use client";

import { useAuth } from "@clerk/nextjs";
import type { Account } from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "../../../../components/Avatar";
import { ApprovalPanel } from "../../../../components/admin/ApprovalPanel";
import { apiFetch } from "../../../../lib/api";
import { friendlyError } from "../../../../lib/errors";
import { useT } from "../../../../components/I18n";

export default function AdminAccountDetailPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const { account } = await apiFetch<{ account: Account }>(`/admin/accounts/${id}`, await getToken());
    setAccount(account);
  }, [getToken, id]);

  useEffect(() => {
    refresh().catch((err) => setError(friendlyError(t, err)));
  }, [t, refresh]);

  if (!account) {
    return error ? (
      <p className="alert" role="alert">
        {error}
      </p>
    ) : (
      <p className="muted">{t("Cargando…")}</p>
    );
  }

  return (
    <main>
      <Link href="/admin/accounts">{t("Volver a cuentas personales")}</Link>
      <div className="cabeza">
        <Avatar name={account.name} url={account.avatarUrl} large />
        <div>
          <h1>{account.name}</h1>
          <p className="muted">{t("De {0}", account.ownerName ?? account.ownerUserId ?? "")}</p>
        </div>
      </div>
      {account.description && <p className="nota">{account.description}</p>}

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
