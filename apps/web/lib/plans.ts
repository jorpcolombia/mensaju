import { PLAN_LIMITS, type Plan, type PlanLimits } from "@messages/shared-types";
import type { T, Text } from "./i18n";

export const PLAN_LABELS: Record<Plan, Text> = { free: "Gratis", premium: "Premium", enterprise: "Enterprise" };

/** 5.000, as it is written in Colombia. es-CO alone leaves four digits together in some browsers. */
export const formatNumber = (t: T, n: number) =>
  n.toLocaleString(t.locale, { useGrouping: "always" } as Intl.NumberFormatOptions);

/** What a fixed plan allows, ready to show. */
export function allowance(t: T, plan: "free" | "premium"): Record<keyof PlanLimits, string> {
  const { contactsPerMonth, messagesPerDay, accounts, broadcastMembers } = PLAN_LIMITS[plan];
  return {
    contactsPerMonth: formatNumber(t, contactsPerMonth!),
    messagesPerDay: formatNumber(t, messagesPerDay!),
    accounts: formatNumber(t, accounts!),
    broadcastMembers: formatNumber(t, broadcastMembers!),
  };
}
