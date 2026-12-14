import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Mis mensajes"), manifest: "/clientes.webmanifest" };
}

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return children;
}
