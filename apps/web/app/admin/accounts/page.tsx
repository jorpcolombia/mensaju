"use client";

import { useAuth } from "@clerk/nextjs";
import type { Account, ListAdminAccountsResponse } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { queueQuery, ReviewQueue, type QueueFilter } from "../../../components/admin/ReviewQueue";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";

export default function AccountsQueuePage() {
  const { getToken } = useAuth();
  const [filter, setFilter] = useState<QueueFilter>("requested");
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<ListAdminAccountsResponse>(
          `/admin/accounts${queueQuery(filter)}`,
          await getToken(),
        );
        setAccounts(res.accounts);
        setError(null);
      } catch (err) {
        setError(friendlyError(err, "No pudimos cargar las cuentas. Recarga la página."));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  return (
    <main>
      <h1>Cuentas personales</h1>
      <p className="muted">Las cuentas de una organización se verifican con ella, no aquí.</p>
      <ReviewQueue items={accounts} basePath="/admin/accounts" filter={filter} onFilter={setFilter} error={error} />
    </main>
  );
}
