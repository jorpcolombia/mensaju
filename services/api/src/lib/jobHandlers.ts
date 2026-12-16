import { deleteConversationData } from "./customerData.js";
import { notifyUnregisteredCustomer } from "./customerNotify.js";
import { sendReportEmail, sendVerificationDecisionEmail, sendVerificationRequestEmail } from "./email.js";
import type { JobHandlers } from "./jobs.js";
import { addLinkPreview } from "./linkPreview.js";
import { sendAutoReplies } from "./autoReplies.js";
import { sendScheduled } from "./scheduled.js";
import { expireMessage, purgeViewOnce } from "./ephemeral.js";
import { notifyMessage } from "./messageDelivery.js";
import { pushToDevice } from "./push.js";
import { notifyAdminsOfReport } from "./reports.js";
import { notifyAdminsOfRequest, notifyOwnersOfDecision } from "./verification.js";
import { deliverWebhook } from "./webhooks.js";

/** Each one throws when it fails, to be tried again, so it must be safe to repeat. */
export const jobHandlers: JobHandlers = {
  messageNotification: ({ messageId }) => notifyMessage(messageId),
  push: ({ deviceId, payload }) => pushToDevice(deviceId, payload),
  customerOutreach: notifyUnregisteredCustomer,
  verificationRequest: notifyAdminsOfRequest,
  verificationRequestEmail: sendVerificationRequestEmail,
  verificationDecision: notifyOwnersOfDecision,
  verificationDecisionEmail: sendVerificationDecisionEmail,
  reportNotice: notifyAdminsOfReport,
  reportEmail: sendReportEmail,
  webhookDelivery: deliverWebhook,
  linkPreview: ({ messageId }) => addLinkPreview(messageId),
  autoReply: ({ messageId }) => sendAutoReplies(messageId),
  scheduledSend: ({ scheduledId }) => sendScheduled(scheduledId),
  expireMessage: ({ messageId }) => expireMessage(messageId),
  purgeViewOnce: ({ messageId }) => purgeViewOnce(messageId),
  deleteConversationData: ({ conversationId }) => deleteConversationData(conversationId),
};
