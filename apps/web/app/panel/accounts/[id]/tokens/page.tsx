"use client";

import type {
  AccountPermission,
  ApiToken,
  CreateApiTokenResponse,
  ListApiTokensResponse,
} from "@messages/shared-types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccountSettings } from "../../../../../components/settings/AccountSettings";
import { PermissionBoxes } from "../../../../../components/settings/PermissionBoxes";
import { formatDate, formatDateTime } from "../../../../../lib/labels";

export default function AccountTokensPage() {
  const { account, path, call, run, fail, setMessage } = useAccountSettings();
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [tokenName, setTokenName] = useState("");
  const [tokenScopes, setTokenScopes] = useState<AccountPermission[]>(["messages:send"]);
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
      <h2>Claves de API</h2>
      <p className="muted">
        Sirven para enviar o leer mensajes de esta cuenta desde tu propio servidor, con el encabezado{" "}
        <code>Authorization: Bearer snd_…</code>.{" "}
        {account.organizationId && (
          <>
            <Link href={`/panel/organizations/${account.organizationId}/api`}>Ver la documentación</Link>.{" "}
          </>
        )}
        También puedes usarlas para <Link href={`/panel/accounts/${account.id}/mcp`}>conectar un asistente de IA</Link>.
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
                          void run(async () => {
                            await call(`${path}/tokens/${t.id}`, "PATCH", { scopes });
                            await load();
                          }, "Permisos guardados.");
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
                              void run(async () => {
                                await call(`${path}/tokens/${t.id}`, "DELETE");
                                await load();
                              }, "Clave revocada.");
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
  );
}
