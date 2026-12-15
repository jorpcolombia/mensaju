import { checkSmsCode, sendSmsCode } from "../onurix.js";

/** Codes by SMS, through Onurix, which makes and checks them. */
export interface SmsOtpProvider {
  sendCode(phoneE164: string): Promise<void>;
  verifyCode(phoneE164: string, code: string): Promise<boolean>;
}

export const smsOtpProvider: SmsOtpProvider = { sendCode: sendSmsCode, verifyCode: checkSmsCode };
