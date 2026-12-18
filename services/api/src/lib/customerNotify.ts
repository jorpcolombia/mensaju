import { env } from "../env.js";
import { customerOutreachSms, sendCustomerOutreachEmail } from "./email.js";
import type { Jobs } from "./jobs.js";
import { sendSms } from "./onurix.js";
import { logger } from "./logger.js";

/**
 * Heads-up to a customer who has not signed in yet, so an agent-initiated thread isn't silently
 * invisible. The message itself is already stored and will be there when the customer signs in.
 *
 * Government-ID-only customers have no reachable channel; they see the
 * thread once they link/verify that ID after signing in.
 */
export async function notifyUnregisteredCustomer(params: Jobs["customerOutreach"]): Promise<void> {
  if (params.type === "email") {
    await sendCustomerOutreachEmail({ to: params.value, language: params.language, senderName: params.senderName });
  } else if (params.type === "phone") {
    const text = customerOutreachSms(params.senderName, params.language);
    if (!env.onurixClientId || !env.onurixKey) {
      logger.info({ to: params.value, text }, "sms (not sent: no provider)");
      return;
    }
    await sendSms(params.value, text);
  }
}
