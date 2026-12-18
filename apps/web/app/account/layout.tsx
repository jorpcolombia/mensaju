import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Tu cuenta"), manifest: "/clientes.webmanifest", robots: { index: false } };
}

export default function CustomerAccountLayout({ children }: { children: ReactNode }) {
  return children;
}
