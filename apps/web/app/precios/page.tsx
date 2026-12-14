import { PLAN_LIMITS } from "@messages/shared-types";
import type { Metadata } from "next";
import { Plans } from "../../components/Plans";
import { SiteHeader } from "../../components/SiteHeader";
import { allowance } from "../../lib/plans";

export const metadata: Metadata = {
  title: "Precios",
  description: `Planes para organizaciones: gratis hasta ${PLAN_LIMITS.free.contactsPerMonth} contactos al mes, Premium hasta ${allowance("premium").contactsPerMonth} y Enterprise a tu medida.`,
};

export default function PricingPage() {
  return (
    <div className="precios">
      <SiteHeader current="precios" />
      <Plans />
    </div>
  );
}
