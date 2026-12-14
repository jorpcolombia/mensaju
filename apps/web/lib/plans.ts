import { PLAN_LIMITS, type Plan, type PlanLimits } from "@messages/shared-types";

export const PLAN_LABELS: Record<Plan, string> = { free: "Gratis", premium: "Premium", enterprise: "Enterprise" };

/** 5.000, as it is written in Colombia. es-CO alone leaves four digits together in some browsers. */
export const formatNumber = (n: number) => n.toLocaleString("es-CO", { useGrouping: "always" } as Intl.NumberFormatOptions);

/** What a fixed plan allows, ready to show. */
export function allowance(plan: "free" | "premium"): Record<keyof PlanLimits, string> {
  const { contactsPerMonth, messagesPerDay } = PLAN_LIMITS[plan];
  return { contactsPerMonth: formatNumber(contactsPerMonth!), messagesPerDay: formatNumber(messagesPerDay!) };
}
