import type { AccountLinkResponse } from "@messages/shared-types";
import {
  accountLinkPath,
  APP_NAME,
  linkQuery,
  MAX_LINK_TEXT_LENGTH,
  utmFromQuery,
  websiteLabel,
} from "@messages/shared-types";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cache } from "react";
import { Avatar } from "./Avatar";
import { Brand } from "./Brand";
import { Seal } from "./Icons";
import { LinkStart } from "./LinkStart";
import { countryName } from "../lib/places";
import { FirstLanguage } from "./FirstLanguage";
import { Flag } from "./Flag";
import { I18nProvider } from "./I18n";
import { LanguageMenu } from "./LanguageMenu";
import { ThemeMenu } from "./ThemeMenu";
import { translator } from "../lib/i18n";
import { dictionaryOf, getChosenLanguage, getLanguage } from "../lib/i18nServer";

/**
 * The page of an account's public link, /m/<name> or /m/<organization>/<channel>
 * (`app/m/[name]`, `app/m/[name]/[channel]`). `name` is what came after /m/, decoded.
 */
type Props = { name: string; query: Record<string, string | string[] | undefined> };

/** Read here and not in the browser so that a chat or social network can show whose link it is. */
const loadAccount = cache(async (name: string): Promise<AccountLinkResponse["account"] | null> => {
  // The API is in this same process. It limits requests by address, so it needs the visitor's.
  const realIp = (await headers()).get("x-real-ip");
  const res = await fetch(
    `http://127.0.0.1:${process.env.PORT ?? 3000}/api/accounts/link/${name.split("/").map(encodeURIComponent).join("/")}`,
    { cache: "no-store", headers: realIp ? { "x-real-ip": realIp } : {} },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Could not load the link: ${res.status}`);
  return ((await res.json()) as AccountLinkResponse).account;
});

/** Who has not chosen a language sees the one the account speaks to its customers in. */
async function accountLanguage(account: AccountLinkResponse["account"] | null) {
  const language = (await getChosenLanguage()) ?? account?.language ?? (await getLanguage());
  return { language, t: translator(language, dictionaryOf(language)) };
}

export async function accountLinkMetadata(name: string): Promise<Metadata> {
  const account = await loadAccount(name);
  const { t } = await accountLanguage(account);
  if (!account) return { title: t("Enlace no disponible"), robots: { index: false } };
  return {
    title: t("Escríbele a {0}", account.name),
    description: account.description || t("Conversa con {0} en {1}.", account.name, APP_NAME),
    manifest: "/clientes.webmanifest",
    robots: { index: account.verified },
  };
}

export async function AccountLinkPage({ name, query }: Props) {
  const account = await loadAccount(name);
  const written = Array.isArray(query.text) ? query.text[0] : query.text;
  const text = written?.trim().slice(0, MAX_LINK_TEXT_LENGTH) || undefined;
  // What the campaign put in the link: kept with the visit when the conversation opens.
  const utm = utmFromQuery(query);
  // A name it had before, or its id while it has a name: the address shown is always the current one.
  if (account?.linkName && name.toLowerCase() !== account.linkName) {
    redirect(`${accountLinkPath(account)}${linkQuery({ text, utm })}`);
  }
  const { t, language } = await accountLanguage(account);
  return (
    <I18nProvider language={language} dictionary={dictionaryOf(language)}>
      <FirstLanguage language={language} />
      <div className="umbral" lang={language}>
        <header className="barra">
          <Brand />
          <div className="fin">
            <ThemeMenu />
            <LanguageMenu />
          </div>
        </header>
        <main>
          {account ? (
            <>
              <div className="quien">
                <Avatar name={account.name} url={account.avatarUrl} large />
                <h1>
                  {account.name} {account.verified && <Seal label={t("Verificada")} />}
                </h1>
                {account.country && (
                  <p className="muted">
                    <Flag country={account.country} /> {countryName(t, account.country)}
                  </p>
                )}
                {account.description && <p>{account.description}</p>}
                {account.websites.length > 0 && (
                  <ul className="enlaces" aria-label={t("Sitios web")}>
                    {account.websites.map((url) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc">
                          {websiteLabel(url)}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {!account.verified && (
                <p className="sin-sello">
                  {t(
                    "Todavía no hemos verificado quién es. No le envíes contraseñas ni datos bancarios.",
                  )}
                </p>
              )}
              <LinkStart
                accountId={account.id}
                name={account.name}
                timeZone={account.timeZone}
                text={text}
                visit={{ link: name, text, utm }}
              />
            </>
          ) : (
            <>
              <h1>{t("Este enlace no está disponible")}</h1>
              <p className="muted">
                {t(
                  "Puede tener un error o haber cambiado. Pídele el enlace de nuevo a quien te lo dio.",
                )}
              </p>
              <p style={{ marginTop: 24 }}>
                <Link className="btn" href="/login">
                  {t("Ir a mis mensajes")}
                </Link>
              </p>
            </>
          )}
        </main>
      </div>
    </I18nProvider>
  );
}
