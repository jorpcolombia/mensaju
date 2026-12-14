import { env } from "../env.js";
import { customerOutreachSms, sendCustomerOutreachEmail } from "./email.js";
import type { Jobs } from "./jobs.js";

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
    if (!env.customSmsApiUrl || !env.customSmsApiKey) {
      console.log(`[sms] ${params.value}: ${text}`);
      return;
    }
    // Assumes the in-house SMS API exposes /sms/send alongside /otp/*; adjust to its real contract.
    const res = await fetch(`${env.customSmsApiUrl}/sms/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.customSmsApiKey}`,
      },
      body: JSON.stringify({ phone: params.value, text }),
    });
    if (!res.ok) throw new Error(`SMS send failed: ${res.status}`);
  }
}
