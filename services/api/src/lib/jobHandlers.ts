import { notifyUnregisteredCustomer } from "./customerNotify.js";
import { sendVerificationDecisionEmail, sendVerificationRequestEmail } from "./email.js";
import type { JobHandlers } from "./jobs.js";
import { notifyMessage } from "./messageDelivery.js";
import { pushToDevice } from "./push.js";
import { notifyAdminsOfRequest, notifyOwnersOfDecision } from "./verification.js";

/** Each one throws when it fails, to be tried again, so it must be safe to repeat. */
export const jobHandlers: JobHandlers = {
  messageNotification: ({ messageId }) => notifyMessage(messageId),
  push: ({ deviceId, payload }) => pushToDevice(deviceId, payload),
  customerOutreach: notifyUnregisteredCustomer,
  verificationRequest: notifyAdminsOfRequest,
  verificationRequestEmail: sendVerificationRequestEmail,
  verificationDecision: notifyOwnersOfDecision,
  verificationDecisionEmail: sendVerificationDecisionEmail,
};
