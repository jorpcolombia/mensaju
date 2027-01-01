import { deleteConversationData } from "./customerData.js";
import { notifyUnregisteredCustomer } from "./customerNotify.js";
import {
  sendNameReviewDecisionEmail,
  sendNameReviewRequestEmail,
  sendReportEmail,
  sendVerificationDecisionEmail,
  sendVerificationRequestEmail,
} from "./email.js";
import type { JobHandlers } from "./jobs.js";
import { addLinkPreview } from "./linkPreview.js";
import { sendAutoReplies } from "./autoReplies.js";
import { sendScheduled } from "./scheduled.js";
import { expireMessage, purgeViewOnce } from "./ephemeral.js";
import { notifyMessage } from "./messageDelivery.js";
import { notifyAdminsOfNameReview, notifyOwnersOfNameDecision } from "./nameReview.js";
import { pushToDevice } from "./push.js";
import { notifyAdminsOfReport } from "./reports.js";
import { addTranscript } from "./transcription.js";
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
  nameReviewRequest: notifyAdminsOfNameReview,
  nameReviewRequestEmail: sendNameReviewRequestEmail,
  nameReviewDecision: notifyOwnersOfNameDecision,
  nameReviewDecisionEmail: sendNameReviewDecisionEmail,
  reportNotice: notifyAdminsOfReport,
  reportEmail: sendReportEmail,
  webhookDelivery: deliverWebhook,
  linkPreview: ({ messageId }) => addLinkPreview(messageId),
  transcription: ({ messageId }) => addTranscript(messageId),
  autoReply: ({ messageId }) => sendAutoReplies(messageId),
  scheduledSend: ({ scheduledId }) => sendScheduled(scheduledId),
  expireMessage: ({ messageId }) => expireMessage(messageId),
  purgeViewOnce: ({ messageId }) => purgeViewOnce(messageId),
  deleteConversationData: ({ conversationId }) => deleteConversationData(conversationId),
};
