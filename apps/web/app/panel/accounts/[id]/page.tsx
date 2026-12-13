"use client";

import { useAuth } from "@clerk/nextjs";
import {
  ACCOUNT_PERMISSIONS,
  type AccountAccessEntry,
  type AccountPermission,
  type ApiToken,
  type CreateApiTokenResponse,
  type GetAccountResponse,
  type ListAccountAccessResponse,
  type ListApiTokensResponse,
  type MyAccount,
} from "@messages/shared-types";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "../../../../components/Avatar";
import { VerificationCard } from "../../../../components/VerificationCard";
import { StatusBadge } from "../../../../components/StatusBadge";
import { apiFetch } from "../../../../lib/api";
import { friendlyError } from "../../../../lib/errors";
import { formatDate, formatDateTime, PERMISSION_LABELS, permissionsText, ROLE_LABELS } from "../../../../lib/labels";
import { uploadAvatar } from "../../../../lib/upload";

function PermissionBoxes({
  value,
  onChange,
  disabled,
}: {
  value: AccountPermission[];
  onChange: (next: AccountPermission[]) => void;
  disabled?: boolean;
}) {
  return (
    <>
      {ACCOUNT_PERMISSIONS.map((p) => (
        <label className="check" key={p}>
          <input
            type="checkbox"
            disabled={disabled}
            checked={value.includes(p)}
            onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))}
          />
          {PERMISSION_LABELS[p]}
        </label>
      ))}
    </>
  );
}

export default function AccountPanelPage() {
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const [account, setAccount] = useState<MyAccount | null>(null);
  const [access, setAccess] = useState<AccountAccessEntry[]>([]);
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [tokenName, setTokenName] = useState("");
  const [tokenScopes, setTokenScopes] = useState<AccountPermission[]>(["messages:send"]);
  const [tokenExpiry, setTokenExpiry] = useState("");
  const [newSecret, setNewSecret] = useState<{ name: string; secret: string } | null>(null);

  const fail = (err: unknown) => setMessage({ text: friendlyError(err), error: true });

  async function load() {
    const token = await getToken();
    const { account } = await apiFetch<GetAccountResponse>(`/accounts/${id}`, token);
    setAccount(account);
    setName(account.name);
    setDescription(account.description ?? "");
    if (!account.canManage) return;

    const { tokens } = await apiFetch<ListApiTokensResponse>(`/accounts/${id}/tokens`, token);
    setTokens(tokens);
    if (account.ownerType === "organization") {
      const { entries } = await apiFetch<ListAccountAccessResponse>(`/accounts/${id}/access`, token);
      setAccess(entries);
    }
  }

  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function run(action: () => Promise<unknown>, ok?: string) {
    setMessage(null);
    try {
      await action();
      await load();
      if (ok) setMessage({ text: ok });
    } catch (err) {
      fail(err);
    }
  }

  const call = async <T,>(path: string, method: string, body?: unknown) =>
    apiFetch<T>(path, await getToken(), { method, body: body ? JSON.stringify(body) : undefined });

  if (!account) {
    return message?.error ? (
      <p className="alert" role="alert">
        {message.text}
      </p>
    ) : (
      <p className="muted">Cargando…</p>
    );
  }

  const orgHref = account.organizationId ? `/panel/organizations/${account.organizationId}` : "/panel";

  if (!account.canManage) {
    return (
      <main>
        <Link href={orgHref}>Volver a la organización</Link>
        <div className="cabeza">
          <Avatar name={account.name} url={account.avatarUrl} />
          <h1>{account.name}</h1>
        </div>
        <p className="nota">
          Puedes usar esta cuenta ({permissionsText(account.permissions).toLowerCase()}), pero solo quien administra la
          organización puede cambiarla.
        </p>
      </main>
    );
  }

  const isOrg = account.ownerType === "organization";

  return (
    <main>
      <Link href={isOrg ? orgHref : "/panel"}>
        {isOrg ? "Volver a la organización" : "Volver a organizaciones y cuentas"}
      </Link>
      <div className="cabeza">
        <Avatar name={account.name} url={account.avatarUrl} />
        <h1>{account.name}</h1>
        <div className="insignias">
          <StatusBadge status={account.approvalStatus} />
          <span className="badge">{isOrg ? "De una organización" : "Personal"}</span>
        </div>
      </div>
      {message && (
        <p className={message.error ? "alert" : "ok"} role={message.error ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      {isOrg ? (
        account.approvalStatus !== "approved" && (
          <p className="nota">
            Las cuentas se verifican junto con su organización. <Link href={orgHref}>Ver la verificación</Link>
          </p>
        )
      ) : (
        <VerificationCard
          subject="tu cuenta"
          status={account.approvalStatus}
          requestedAt={account.verificationRequestedAt}
          decisionNote={account.decisionNote}
          canRequest
          onRequest={(note) =>
            run(
              () => call(`/accounts/${id}/verification`, "POST", note ? { note } : {}),
              "Solicitud enviada. Te avisaremos por correo cuando haya una decisión.",
            )
          }
        />
      )}

      <section>
        <h2>Perfil</h2>
        <p className="muted">Es lo que ven tus clientes cuando les escribes.</p>
        <div className="perfil">
          <div className="foto">
            <Avatar name={account.name} url={account.avatarUrl} large />
            <label className="btn small">
              {account.avatarUrl ? "Cambiar foto" : "Subir foto"}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  void run(async () => {
                    const token = await getToken();
                    const avatarKey = await uploadAvatar(file, id, token);
                    await call(`/accounts/${id}`, "PATCH", { avatarKey });
                  }, "Foto actualizada.");
                }}
              />
            </label>
            {account.avatarUrl && (
              <button
                className="link-btn"
                onClick={() => void run(() => call(`/accounts/${id}`, "PATCH", { avatarKey: null }), "Foto quitada.")}
              >
                Quitar foto
              </button>
            )}
          </div>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => call(`/accounts/${id}`, "PATCH", { name, description }), "Perfil guardado.");
            }}
          >
            <label className="field">
              <span>Nombre</span>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="field">
              <span>Descripción</span>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <div>
              <button className="btn primary" disabled={!name.trim()}>
                Guardar perfil
              </button>
            </div>
          </form>
        </div>
      </section>

      {isOrg && (
        <section>
          <h2>Quién puede usar esta cuenta</h2>
          <p className="muted">
            Quien administra la organización siempre tiene acceso. Un miembro sin permisos no ve la cuenta.
          </p>
          <ul className="lista">
            {access.map((e) => (
              <li key={e.userId}>
                <div className="crece">
                  <strong>{e.displayName}</strong>
                  <div className="muted">{ROLE_LABELS[e.orgRole]}</div>
                </div>
                {e.implicit ? (
                  <span className="muted">Acceso completo</span>
                ) : (
                  <div>
                    <PermissionBoxes
                      value={e.permissions}
                      onChange={(permissions) =>
                        void run(() => call(`/accounts/${id}/access/${e.userId}`, "PUT", { permissions }))
                      }
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Claves de API</h2>
        <p className="muted">
          Sirven para enviar o leer mensajes de esta cuenta desde tu propio servidor, con el encabezado{" "}
          <code>Authorization: Bearer snd_…</code>
        </p>
        {newSecret && (
          <div className="secreto" role="status">
            <strong>Copia ahora la clave «{newSecret.name}». No la volveremos a mostrar.</strong>
            <code>{newSecret.secret}</code>
            <div className="row">
              <button
                className="btn small primary"
                onClick={() => void navigator.clipboard?.writeText(newSecret.secret)}
              >
                Copiar clave
              </button>
              <button className="btn small" onClick={() => setNewSecret(null)}>
                Ya la guardé
              </button>
            </div>
          </div>
        )}
        {tokens.length > 0 && (
          <div className="tabla">
            <table>
              <thead>
                <tr>
                  <th>Clave</th>
                  <th>Permisos</th>
                  <th>Último uso</th>
                  <th>
                    <span className="visually-hidden">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((t) => {
                  const expired = Boolean(t.expiresAt && new Date(t.expiresAt).getTime() <= Date.now());
                  const inactive = Boolean(t.revokedAt) || expired;
                  return (
                    <tr key={t.id}>
                      <td>
                        <span className={inactive ? "inactivo" : undefined}>{t.name}</span>
                        <div className="muted">
                          <code>{t.prefix}…</code>
                          {t.revokedAt && " · revocada"}
                          {!t.revokedAt && expired && " · vencida"}
                          {!inactive && t.expiresAt && ` · vence el ${formatDate(t.expiresAt)}`}
                        </div>
                      </td>
                      <td>
                        <PermissionBoxes
                          value={t.scopes}
                          disabled={inactive}
                          onChange={(scopes) => {
                            if (scopes.length === 0) {
                              return setMessage({ text: "La clave necesita al menos un permiso.", error: true });
                            }
                            void run(() => call(`/accounts/${id}/tokens/${t.id}`, "PATCH", { scopes }));
                          }}
                        />
                      </td>
                      <td className="muted">{t.lastUsedAt ? formatDateTime(t.lastUsedAt) : "Nunca usada"}</td>
                      <td>
                        {!t.revokedAt && (
                          <button
                            className="btn small danger"
                            onClick={() => {
                              if (window.confirm(`¿Revocar «${t.name}»? Lo que la use dejará de funcionar de inmediato.`)) {
                                void run(() => call(`/accounts/${id}/tokens/${t.id}`, "DELETE"), "Clave revocada.");
                              }
                            }}
                          >
                            Revocar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <h3>Crear una clave</h3>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const created = await call<CreateApiTokenResponse>(`/accounts/${id}/tokens`, "POST", {
                name: tokenName.trim(),
                scopes: tokenScopes,
                // End of the chosen day, in the viewer's time zone.
                ...(tokenExpiry ? { expiresAt: new Date(`${tokenExpiry}T23:59:59`).toISOString() } : {}),
              });
              setNewSecret({ name: created.token.name, secret: created.secret });
              setTokenName("");
              setTokenExpiry("");
            });
          }}
        >
          <label className="field">
            <span>Nombre</span>
            <input value={tokenName} onChange={(e) => setTokenName(e.target.value)} />
            <small>Para reconocerla después, por ejemplo: servidor de facturación</small>
          </label>
          <div role="group" aria-label="Permisos de la clave">
            <PermissionBoxes value={tokenScopes} onChange={setTokenScopes} />
          </div>
          <label className="field">
            <span>Vence el (opcional)</span>
            <input type="date" value={tokenExpiry} onChange={(e) => setTokenExpiry(e.target.value)} />
          </label>
          <div>
            <button className="btn primary" disabled={!tokenName.trim() || tokenScopes.length === 0}>
              Crear clave
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
