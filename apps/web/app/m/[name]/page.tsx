import type { AccountLinkResponse } from "@messages/shared-types";
import { APP_NAME } from "@messages/shared-types";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { cache } from "react";
import { Avatar } from "../../../components/Avatar";
import { Brand } from "../../../components/Brand";
import { Seal } from "../../../components/Icons";
import { LinkStart } from "../../../components/LinkStart";
import { countryName } from "../../../lib/places";

type Props = { params: Promise<{ name: string }>; searchParams: Promise<{ text?: string | string[] }> };

const MAX_TEXT = 4096;

/** Read here and not in the browser so that a chat or social network can show whose link it is. */
const loadAccount = cache(async (name: string): Promise<AccountLinkResponse["account"] | null> => {
  // The API is in this same process. It limits requests by address, so it needs the visitor's.
  const realIp = (await headers()).get("x-real-ip");
  const res = await fetch(
    `http://127.0.0.1:${process.env.PORT ?? 3000}/api/accounts/link/${encodeURIComponent(decodeURIComponent(name))}`,
    { cache: "no-store", headers: realIp ? { "x-real-ip": realIp } : {} },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Could not load the link: ${res.status}`);
  return ((await res.json()) as AccountLinkResponse).account;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const account = await loadAccount((await params).name);
  if (!account) return { title: "Enlace no disponible", robots: { index: false } };
  return {
    title: `Escríbele a ${account.name}`,
    description: account.description || `Conversa con ${account.name} en ${APP_NAME}.`,
    manifest: "/clientes.webmanifest",
    robots: { index: account.verified },
  };
}

export default async function AccountLinkPage({ params, searchParams }: Props) {
  const account = await loadAccount((await params).name);
  const { text } = await searchParams;
  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
      </header>
      <main>
        {account ? (
          <>
            <div className="quien">
              <Avatar name={account.name} url={account.avatarUrl} large />
              <h1>
                {account.name} {account.verified && <Seal label="Verificada" />}
              </h1>
              {account.country && <p className="muted">{countryName(account.country)}</p>}
              {account.description && <p>{account.description}</p>}
            </div>
            {!account.verified && (
              <p className="sin-sello">
                Todavía no hemos verificado quién es. No le envíes contraseñas ni datos bancarios.
              </p>
            )}
            <LinkStart
              accountId={account.id}
              name={account.name}
              timeZone={account.timeZone}
              text={(Array.isArray(text) ? text[0] : text)?.trim().slice(0, MAX_TEXT) || undefined}
            />
          </>
        ) : (
          <>
            <h1>Este enlace no está disponible</h1>
            <p className="muted">Puede tener un error o haber cambiado. Pídele el enlace de nuevo a quien te lo dio.</p>
            <p style={{ marginTop: 24 }}>
              <Link className="btn" href="/c">
                Ir a mis mensajes
              </Link>
            </p>
          </>
        )}
      </main>
    </div>
  );
}
