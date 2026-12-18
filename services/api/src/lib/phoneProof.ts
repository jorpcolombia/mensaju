import type { PhoneProof } from "@messages/shared-types";
import { normalizeIdentifier } from "./identity.js";
import { checkOtp } from "./otp/channels.js";
import { takeWhatsAppLogin } from "./whatsappLogin.js";

/** The phone someone just proved they have, in E.164: a code we sent to it, or a WhatsApp sign-in. */
export async function provenPhone(proof: PhoneProof): Promise<string> {
  if (proof.whatsappLoginId) return takeWhatsAppLogin(proof.whatsappLoginId);
  const phone = normalizeIdentifier("phone", proof.phone!);
  await checkOtp(phone, proof.code!);
  return phone;
}
