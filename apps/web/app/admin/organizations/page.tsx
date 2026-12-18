"use client";

import { useAuth } from "@clerk/nextjs";
import type { ListPendingOrganizationsResponse, Organization } from "@messages/shared-types";
import { useEffect, useState } from "react";
import { queueQuery, ReviewQueue, type QueueFilter } from "../../../components/admin/ReviewQueue";
import { apiFetch } from "../../../lib/api";
import { friendlyError } from "../../../lib/errors";
import { useT } from "../../../components/I18n";

export default function OrganizationsQueuePage() {
  const t = useT();
  const { getToken } = useAuth();
  const [filter, setFilter] = useState<QueueFilter>("pending");
  const [organizations, setOrganizations] = useState<Organization[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [loadingMore, setLoadingMore] = useState(false);

  /** The first page of the filter, or the next one after `cursor`. */
  async function load(cursor?: string) {
    const query = new URLSearchParams(queueQuery(filter).slice(1));
    if (cursor) query.set("cursor", cursor);
    const res = await apiFetch<ListPendingOrganizationsResponse>(`/admin/organizations${query.toString() ? `?${query}` : ""}`, await getToken());
    setOrganizations((current) => (cursor ? [...(current ?? []), ...res.organizations] : res.organizations));
    setNextCursor(res.nextCursor);
  }

  useEffect(() => {
    void (async () => {
      try {
        await load();
        setError(null);
      } catch (err) {
        setError(friendlyError(t, err, t("No pudimos cargar las organizaciones. Recarga la página.")));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      await load(nextCursor);
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos cargar las organizaciones. Recarga la página.")));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <main>
      <h1>{t("Organizaciones")}</h1>
      <ReviewQueue
        items={organizations}
        basePath="/admin/organizations"
        filter={filter}
        onFilter={setFilter}
        error={error}
      />
      {nextCursor && !error && (
        <button className="btn small" disabled={loadingMore} onClick={() => void loadMore()}>
          {t("Cargar más")}
        </button>
      )}
    </main>
  );
}
