"use client";

import { useAuth } from "@clerk/nextjs";
import type { Account, ListAdminAccountsResponse } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { queueQuery, ReviewQueue, type QueueFilter } from "../../../components/admin/ReviewQueue";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";
import { useT } from "../../../components/I18n";

export default function AccountsQueuePage() {
  const t = useT();
  const { getToken } = useAuth();
  const [filter, setFilter] = useState<QueueFilter>("pending");
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<ListAdminAccountsResponse>(`/admin/accounts${queueQuery(filter)}`, await getToken());
        setAccounts(res.accounts);
        setError(null);
      } catch (err) {
        setError(friendlyError(t, err, t("No pudimos cargar las cuentas. Recarga la página.")));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  return (
    <main>
      <h1>{t("Cuentas personales")}</h1>
      <p className="muted">{t("Las cuentas de una organización se verifican con ella, no aquí.")}</p>
      <ReviewQueue items={accounts} basePath="/admin/accounts" filter={filter} onFilter={setFilter} error={error} />
    </main>
  );
}
