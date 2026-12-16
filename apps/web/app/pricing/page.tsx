import type { Metadata } from "next";
import { Plans } from "../../components/Plans";
import { SiteFooter } from "../../components/SiteFooter";
import { SiteHeader } from "../../components/SiteHeader";
import { getT } from "../../lib/i18nServer";
import { allowance } from "../../lib/plans";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Precios"),
    description: t(
      "Planes para organizaciones: gratis hasta {0} contactos al mes, Premium hasta {1} y Enterprise a tu medida.",
      allowance(t, "free").contactsPerMonth,
      allowance(t, "premium").contactsPerMonth,
    ),
  };
}

export default function PricingPage() {
  return (
    <div className="precios">
      <SiteHeader current="pricing" />
      <Plans />
      <SiteFooter />
    </div>
  );
}
