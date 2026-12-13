"use client";

import { useAuth } from "@clerk/nextjs";
import type { Organization } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { queueQuery, ReviewQueue, type QueueFilter } from "../../../components/admin/ReviewQueue";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";

export default function OrganizationsQueuePage() {
  const { getToken } = useAuth();
  const [filter, setFilter] = useState<QueueFilter>("requested");
  const [organizations, setOrganizations] = useState<Organization[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<{ organizations: Organization[] }>(
          `/admin/organizations${queueQuery(filter)}`,
          await getToken(),
        );
        setOrganizations(res.organizations);
        setError(null);
      } catch (err) {
        setError(friendlyError(err, "No pudimos cargar las organizaciones. Recarga la página."));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  return (
    <main>
      <h1>Organizaciones</h1>
      <ReviewQueue
        items={organizations}
        basePath="/admin/organizations"
        filter={filter}
        onFilter={setFilter}
        error={error}
      />
    </main>
  );
}
