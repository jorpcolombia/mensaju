import { enUS, esMX, ptBR } from "@clerk/localizations";
import { ClerkProvider } from "@clerk/nextjs";
import { APP_NAME } from "@messages/shared-types";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Atkinson_Hyperlegible, Gabarito } from "next/font/google";
import type { ReactNode } from "react";
import { I18nProvider } from "../components/I18n";
import { StaffSignOut } from "../components/StaffSignOut";
import { dictionaryOf, getLanguage, getT } from "../lib/i18nServer";
import { siteUrl } from "../lib/siteUrl";
import { serverTheme, THEME_COOKIE, THEME_SCRIPT } from "../lib/theme";
import "./globals.css";

const titular = Gabarito({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-titular" });
// Customers of any age and eyesight read messages here, hence a typeface built for legibility.
const texto = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-texto" });

const CLERK_TEXTS = { es: esMX, en: enUS, pt: ptBR };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    // Link previews need absolute image URLs. Read at each request: the layout reads cookies, so every
    // page is rendered on demand.
    metadataBase: siteUrl(),
    title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
    description: t("Mensajes entre organizaciones verificadas y sus clientes."),
    // Phones can install the web app. Each side has its own, which opens its own inbox.
    manifest: "/equipo.webmanifest",
  };
}
export const viewport: Viewport = { themeColor: "#0f3d3e" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const language = await getLanguage();
  const theme = serverTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    // Light until the person chooses; THEME_SCRIPT sets it before React hydrates when the device decides.
    <html
      lang={language}
      className={`${titular.variable} ${texto.variable}`}
      data-theme={theme}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ClerkProvider
          localization={CLERK_TEXTS[language]}
          appearance={{
            // Clerk's sign-in and account screens follow the theme through the same tokens.
            variables: {
              colorPrimary: "var(--petroleo)",
              colorPrimaryForeground: "var(--sobre-petroleo)",
              colorForeground: "var(--tinta)",
              colorMutedForeground: "var(--gris)",
              colorBackground: "var(--papel)",
              colorInput: "var(--papel)",
              colorInputForeground: "var(--tinta)",
              colorNeutral: "var(--tinta)",
              borderRadius: "12px",
              fontFamily: "var(--font-texto), sans-serif",
            },
          }}
        >
          <I18nProvider language={language} dictionary={dictionaryOf(language)}>
            <StaffSignOut />
            {children}
          </I18nProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
