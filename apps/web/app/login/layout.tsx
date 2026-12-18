import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getT } from "../../lib/i18nServer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Entrar"), robots: { index: false } };
}

export default function EnterLayout({ children }: { children: ReactNode }) {
  return children;
}
