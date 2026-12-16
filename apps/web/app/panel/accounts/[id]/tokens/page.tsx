"use client";

import type {
  ApiToken,
  ApiTokenScope,
  CreateApiTokenResponse,
  ListApiTokensResponse,
} from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { PermissionBoxes } from "../../../../../components/settings/PermissionBoxes";
import { formatDate, formatDateTime } from "../../../../../lib/labels";
import { useT } from "../../../../../components/I18n";

export default function AccountTokensPage() {
  const t = useT();
  const { account, path, call, run, fail, setMessage } = useAccountSettings();
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [tokenName, setTokenName] = useState("");
  const [tokenScopes, setTokenScopes] = useState<ApiTokenScope[]>(["messages:send"]);
  const [tokenExpiry, setTokenExpiry] = useState("");
  const [newSecret, setNewSecret] = useState<{ name: string; secret: string } | null>(null);

  async function load() {
    setTokens((await call<ListApiTokensResponse>(`${path}/tokens`)).tokens);
  }
  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <h2>{t("Claves de API")}</h2>
      <p className="muted">
        {t.rich(
          "Sirven para enviar o leer mensajes de esta cuenta desde tu propio servidor, con el encabezado {0}. También puedes usarlas para {1}.",
          <code>Authorization: Bearer snd_…</code>,
          <Link href={`/panel/accounts/${account.id}/mcp`}>{t("conectar un asistente de IA")}</Link>,
        )}{" "}
        {account.organizationId && (
          <Link href={`/panel/organizations/${account.organizationId}/api`}>{t("Ver la documentación")}</Link>
        )}
      </p>
      {newSecret && (
        <div className="secreto" role="status">
          <strong>{t("Copia ahora la clave «{0}». No la volveremos a mostrar.", newSecret.name)}</strong>
          <code>{newSecret.secret}</code>
          <div className="row">
            <button className="btn small primary" onClick={() => void navigator.clipboard?.writeText(newSecret.secret)}>
              {t("Copiar clave")}
            </button>
            <button className="btn small" onClick={() => setNewSecret(null)}>
              {t("Ya la guardé")}
            </button>
          </div>
        </div>
      )}
      {tokens.length > 0 && (
        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th>{t("Clave")}</th>
                <th>{t("Permisos")}</th>
                <th>{t("Último uso")}</th>
                <th>
                  <span className="visually-hidden">{t("Acciones")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tokens.map((token) => {
                const expired = Boolean(token.expiresAt && new Date(token.expiresAt).getTime() <= Date.now());
                const inactive = Boolean(token.revokedAt) || expired;
                return (
                  <tr key={token.id}>
                    <td>
                      <span className={inactive ? "inactivo" : undefined}>{token.name}</span>
                      <div className="muted">
                        <code>{token.prefix}…</code>
                        {token.revokedAt && ` · ${t("revocada")}`}
                        {!token.revokedAt && expired && ` · ${t("vencida")}`}
                        {!inactive && token.expiresAt && ` · ${t("vence el {0}", formatDate(t, token.expiresAt))}`}
                      </div>
                    </td>
                    <td>
                      <PermissionBoxes
                        tokenScopes
                        value={token.scopes}
                        disabled={inactive}
                        onChange={(scopes) => {
                          if (scopes.length === 0) {
                            return setMessage({ text: t("La clave necesita al menos un permiso."), error: true });
                          }
                          void run(async () => {
                            await call(`${path}/tokens/${token.id}`, "PATCH", { scopes });
                            await load();
                          }, t("Permisos guardados."));
                        }}
                      />
                    </td>
                    <td className="muted">
                      {token.lastUsedAt ? formatDateTime(t, token.lastUsedAt) : t("Nunca usada")}
                    </td>
                    <td>
                      {!token.revokedAt && (
                        <button
                          className="btn small danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                t("¿Revocar «{0}»? Lo que la use dejará de funcionar de inmediato.", token.name),
                              )
                            ) {
                              void run(async () => {
                                await call(`${path}/tokens/${token.id}`, "DELETE");
                                await load();
                              }, t("Clave revocada."));
                            }
                          }}
                        >
                          {t("Revocar")}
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

      <h3>{t("Crear una clave")}</h3>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const created = await call<CreateApiTokenResponse>(`${path}/tokens`, "POST", {
              name: tokenName.trim(),
              scopes: tokenScopes,
              // End of the chosen day, in the viewer's time zone.
              ...(tokenExpiry ? { expiresAt: new Date(`${tokenExpiry}T23:59:59`).toISOString() } : {}),
            });
            setNewSecret({ name: created.token.name, secret: created.secret });
            setTokenName("");
            setTokenExpiry("");
            await load();
          });
        }}
      >
        <label className="field">
          <span>{t("Nombre")}</span>
          <input value={tokenName} onChange={(e) => setTokenName(e.target.value)} />
          <small>{t("Para reconocerla después, por ejemplo: servidor de facturación")}</small>
        </label>
        <div role="group" aria-label={t("Permisos de la clave")}>
          <PermissionBoxes tokenScopes value={tokenScopes} onChange={setTokenScopes} />
        </div>
        <label className="field">
          <span>{t("Vence el (opcional)")}</span>
          <input type="date" value={tokenExpiry} onChange={(e) => setTokenExpiry(e.target.value)} />
        </label>
        <div>
          <button className="btn primary" disabled={!tokenName.trim() || tokenScopes.length === 0}>
            {t("Crear clave")}
          </button>
        </div>
      </form>
    </section>
  );
}
