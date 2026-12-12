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
import { apiFetch } from "../../../../lib/api";
import { uploadAvatar } from "../../../../lib/upload";

const PERMISSION_LABELS: Record<AccountPermission, string> = {
  "messages:read": "Read messages",
  "messages:send": "Send messages",
};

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

  const fail = (err: unknown) => setMessage({ text: friendly(err), error: true });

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

  if (!account) return <p className={message?.error ? "alert" : undefined}>{message?.text ?? "Loading…"}</p>;

  if (!account.canManage) {
    return (
      <main>
        <h1>{account.name}</h1>
        <p>You can use this account ({account.permissions.join(", ")}), but only an organization admin can change it.</p>
        {account.organizationId && <Link href={`/panel/organizations/${account.organizationId}`}>Back to organization</Link>}
      </main>
    );
  }

  const isOrg = account.ownerType === "organization";

  return (
    <main>
      <p className="muted">
        {isOrg && account.organizationId ? (
          <Link href={`/panel/organizations/${account.organizationId}`}>← Organization</Link>
        ) : (
          <Link href="/panel">← My panel</Link>
        )}
      </p>
      <h1>{account.name}</h1>
      <p className="muted">
        {isOrg ? "Organization account" : "Personal account — only you can access it"}{" "}
        <span className={`badge ${account.approvalStatus}`}>{account.approvalStatus}</span>
      </p>
      {message && (
        <p className={message.error ? "alert" : "ok"} role={message.error ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      {isOrg ? (
        <p className="muted">
          Verification covers the whole organization.
          {account.organizationId && (
            <>
              {" "}
              <Link href={`/panel/organizations/${account.organizationId}`}>See the organization</Link>.
            </>
          )}
        </p>
      ) : (
        <VerificationCard
          subject="your account"
          status={account.approvalStatus}
          requestedAt={account.verificationRequestedAt}
          decisionNote={account.decisionNote}
          canRequest
          onRequest={(note) =>
            run(
              () => call(`/accounts/${id}/verification`, "POST", note ? { note } : {}),
              "Verification requested. We will email you when it is decided.",
            )
          }
        />
      )}

      <h2>Profile</h2>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="stack" style={{ justifyItems: "start" }}>
          <Avatar name={account.name} url={account.avatarUrl} large />
          <label>
            <span className="muted">Change photo</span>
            <br />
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
                }, "Photo updated.");
              }}
            />
          </label>
          {account.avatarUrl && (
            <button onClick={() => void run(() => call(`/accounts/${id}`, "PATCH", { avatarKey: null }), "Photo removed.")}>
              Remove photo
            </button>
          )}
        </div>
        <div className="stack" style={{ flex: 1 }}>
          <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <textarea
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div>
            <button
              disabled={!name.trim()}
              onClick={() => void run(() => call(`/accounts/${id}`, "PATCH", { name, description }), "Profile saved.")}
            >
              Save profile
            </button>
          </div>
        </div>
      </div>

      {isOrg && (
        <>
          <h2>Who can use this account</h2>
          <p className="muted">
            Organization admins always have full access. Give other members access to read the
            account&apos;s messages (and optionally reply). Members without any permission cannot see the
            account at all.
          </p>
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Permissions</th>
              </tr>
            </thead>
            <tbody>
              {access.map((e) => (
                <tr key={e.userId}>
                  <td>
                    {e.displayName} <span className="badge">{e.orgRole}</span>
                  </td>
                  <td>
                    {e.implicit ? (
                      <span className="muted">Full access (organization admin)</span>
                    ) : (
                      <PermissionBoxes
                        value={e.permissions}
                        onChange={(permissions) =>
                          void run(() => call(`/accounts/${id}/access/${e.userId}`, "PUT", { permissions }))
                        }
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2>API tokens</h2>
      <p className="muted">
        Use a token to send or read messages for this account from your own server:{" "}
        <code>Authorization: Bearer snd_…</code>. Each token has its own permissions.
      </p>
      {newSecret && (
        <div role="status">
          <p>
            Token <strong>{newSecret.name}</strong> created. Copy it now — it will not be shown again.
          </p>
          <p className="secret">{newSecret.secret}</p>
          <button onClick={() => void navigator.clipboard?.writeText(newSecret.secret)}>Copy</button>{" "}
          <button onClick={() => setNewSecret(null)}>I have saved it</button>
        </div>
      )}
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Permissions</th>
            <th>Last used</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {tokens.length === 0 && (
            <tr>
              <td colSpan={4} className="muted">
                No tokens yet.
              </td>
            </tr>
          )}
          {tokens.map((t) => {
            const expired = t.expiresAt && new Date(t.expiresAt).getTime() <= Date.now();
            const inactive = Boolean(t.revokedAt) || Boolean(expired);
            return (
              <tr key={t.id} style={inactive ? { opacity: 0.55 } : undefined}>
                <td>
                  {t.name}
                  <div className="muted">
                    <code>{t.prefix}…</code>
                    {t.revokedAt && " · revoked"}
                    {!t.revokedAt && expired && " · expired"}
                    {!inactive && t.expiresAt && ` · expires ${new Date(t.expiresAt).toLocaleDateString()}`}
                  </div>
                </td>
                <td>
                  <PermissionBoxes
                    value={t.scopes}
                    disabled={inactive}
                    onChange={(scopes) => {
                      if (scopes.length === 0) return setMessage({ text: "A token needs at least one permission.", error: true });
                      void run(() => call(`/accounts/${id}/tokens/${t.id}`, "PATCH", { scopes }));
                    }}
                  />
                </td>
                <td className="muted">{t.lastUsedAt ? new Date(t.lastUsedAt).toLocaleString() : "never"}</td>
                <td>
                  {!t.revokedAt && (
                    <button
                      onClick={() => {
                        if (window.confirm(`Revoke "${t.name}"? Anything using it will stop working immediately.`)) {
                          void run(() => call(`/accounts/${id}/tokens/${t.id}`, "DELETE"), "Token revoked.");
                        }
                      }}
                    >
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h3>Create a token</h3>
      <div className="stack">
        <input
          placeholder="Name, e.g. “billing server”"
          value={tokenName}
          onChange={(e) => setTokenName(e.target.value)}
        />
        <div>
          <PermissionBoxes value={tokenScopes} onChange={setTokenScopes} />
        </div>
        <label>
          <span className="muted">Expires (optional)</span>{" "}
          <input type="date" value={tokenExpiry} onChange={(e) => setTokenExpiry(e.target.value)} />
        </label>
        <div>
          <button
            disabled={!tokenName.trim() || tokenScopes.length === 0}
            onClick={() =>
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
              })
            }
          >
            Create token
          </button>
        </div>
      </div>
    </main>
  );
}

function friendly(err: unknown): string {
  const text = String((err as Error).message ?? err);
  if (text.includes("too_many_tokens")) return "This account has too many active tokens. Revoke some first.";
  if (text.includes("expiry_in_past")) return "The expiry date must be in the future.";
  if (text.includes("already_requested")) return "A verification request is already waiting for review.";
  if (text.includes("already_approved")) return "This account is already verified.";
  if (text.includes("avatar_too_large")) return "The photo must be 5 MB or smaller.";
  if (text.includes("403")) return "You do not have permission to do that.";
  return text;
}
