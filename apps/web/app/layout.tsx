import { esMX } from "@clerk/localizations";
import { ClerkProvider } from "@clerk/nextjs";
import { APP_NAME } from "@messages/shared-types";
import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Gabarito } from "next/font/google";
import type { ReactNode } from "react";
import { StaffSignOut } from "../components/StaffSignOut";
import "./globals.css";

const titular = Gabarito({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-titular" });
// Customers of any age and eyesight read messages here, hence a typeface built for legibility.
const texto = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-texto" });

export const metadata: Metadata = {
  // Link previews need absolute image URLs. Read at build time, since these pages are prerendered.
  metadataBase: new URL(process.env.WEB_BASE_URL || "http://localhost:3000"),
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Mensajes entre organizaciones verificadas y sus clientes.",
  // Phones can install the web app. Each side has its own, which opens its own inbox.
  manifest: "/equipo.webmanifest",
};
export const viewport: Viewport = { themeColor: "#0f3d3e" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${titular.variable} ${texto.variable}`}>
      <body>
        <ClerkProvider
          localization={esMX}
          appearance={{ variables: { colorPrimary: "#0f3d3e", colorForeground: "#12282a", borderRadius: "12px", fontFamily: "var(--font-texto), sans-serif" } }}
        >
          <StaffSignOut />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
