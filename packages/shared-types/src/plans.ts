export const PLANS = ["free", "premium", "enterprise"] as const;
export type Plan = (typeof PLANS)[number];

/** A missing number means there is no limit. */
export interface PlanLimits {
  /** Different customers the team writes to in a calendar month. */
  contactsPerMonth?: number;
  /** Messages the team sends in a day, API tokens included. What customers write never counts. */
  messagesPerDay?: number;
}

/** What each plan allows. An Enterprise one can carry its own limits, as agreed with the company. */
export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: { contactsPerMonth: 500, messagesPerDay: 100 },
  premium: { contactsPerMonth: 5000, messagesPerDay: 1000 },
  enterprise: {},
};

/** Days and months of the plans start at midnight here, whatever the server's clock says. */
export const PLAN_TIME_ZONE = "America/Bogota";

/** The plan of an organization or a personal account, with what it has used. */
export interface PlanStatus {
  plan: Plan;
  limits: PlanLimits;
  usage: { contactsThisMonth: number; messagesToday: number };
}
