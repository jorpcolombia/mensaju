"use client";

import { useAuth } from "@clerk/nextjs";
import type {
  Account,
  ListAdminAccountsResponse,
  ListStickerPacksResponse,
  Organization,
  Sticker,
  StickerPack,
} from "@messages/shared-types";
import { websiteLabel } from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "../../../../components/Avatar";
import { ApprovalPanel } from "../../../../components/admin/ApprovalPanel";
import { apiFetch } from "../../../../lib/api";
import { friendlyError } from "../../../../lib/errors";
import { useT } from "../../../../components/I18n";

export default function OrganizationDetailPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [packs, setPacks] = useState<StickerPack[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const token = await getToken();
    const [{ organization }, { accounts }, { packs }] = await Promise.all([
      apiFetch<{ organization: Organization }>(`/admin/organizations/${id}`, token),
      apiFetch<ListAdminAccountsResponse>(`/admin/organizations/${id}/accounts`, token),
      apiFetch<ListStickerPacksResponse>(`/admin/organizations/${id}/sticker-packs`, token),
    ]);
    setOrganization(organization);
    setAccounts(accounts);
    setPacks(packs);
  }, [getToken, id]);

  useEffect(() => {
    refresh().catch((err) => setError(friendlyError(t, err)));
  }, [t, refresh]);

  async function takeDown(sticker: Sticker) {
    if (
      !window.confirm(
        t("¿Retirar el sticker «{0}»? Dejará de verse también en los mensajes ya enviados.", sticker.label),
      )
    ) {
      return;
    }
    setError(null);
    try {
      await apiFetch(`/admin/stickers/${sticker.id}`, await getToken(), { method: "DELETE" });
      await refresh();
    } catch (err) {
      setError(friendlyError(t, err, t("No pudimos retirar el sticker. Inténtalo de nuevo.")));
    }
  }
  const stickers = packs.flatMap((pack) => pack.stickers);

  if (!organization) {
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
      <Link href="/admin/organizations">{t("Volver a organizaciones")}</Link>
      <div className="cabeza">
        <Avatar name={organization.name} url={organization.avatarUrl} />
        <h1>{organization.name}</h1>
      </div>
      {organization.websites.length > 0 && (
        <ul className="enlaces">
          {organization.websites.map((url) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noopener noreferrer">
                {websiteLabel(url)}
              </a>
            </li>
          ))}
        </ul>
      )}
      {organization.description && <p className="nota">{organization.description}</p>}

      <ApprovalPanel
        basePath={`/admin/organizations/${id}`}
        status={organization.approvalStatus}
        requestedAt={organization.verificationRequestedAt}
        requestNote={organization.verificationNote}
        decisionNote={organization.decisionNote}
        onDecided={refresh}
      />

      <section>
        <h2>{t("Cuentas que quedan verificadas con ella")}</h2>
        {accounts.length === 0 && <p className="muted">{t("Aún no tiene cuentas.")}</p>}
        {accounts.length > 0 && (
          <ul className="lista">
            {accounts.map((a) => (
              <li key={a.id}>
                <Avatar name={a.name} url={a.avatarUrl} />
                <div className="crece">
                  <strong>{a.name}</strong>
                  {a.description && <div className="muted">{a.description}</div>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>{t("Stickers")}</h2>
        <p className="muted">
          {stickers.length > 0
            ? t("Los que subió la organización. Retira los que incumplan las reglas.")
            : t("No ha subido stickers.")}
        </p>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {stickers.length > 0 && (
          <ul className="stickers-paquete">
            {stickers.map((sticker) => (
              <li key={sticker.id}>
                <img src={sticker.url} alt={sticker.label} width={96} height={96} loading="lazy" />
                <button type="button" className="link-btn" onClick={() => void takeDown(sticker)}>
                  {t("Retirar")}
                  <span className="visually-hidden"> {sticker.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
