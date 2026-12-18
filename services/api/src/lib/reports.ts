import { Account, AccountReport, Message, type AccountReportDoc, type ConversationDoc } from "@messages/db";
import { messagePreview } from "@messages/shared-types";
import type { AccountReport as AccountReportDto, ReportConversationRequest } from "@messages/shared-types";
import type { HydratedDocument } from "mongoose";
import { env } from "../env.js";
import { enqueue, enqueueOrThrow } from "./jobs.js";
import { setBlocked } from "./messageRequests.js";
import { adminRecipients } from "./verification.js";

/** What the admins see of the conversation: the last messages, as they were when it was reported. */
const KEPT_MESSAGES = 10;

/**
 * A customer reports the account of one of their conversations. Reporting it again while the first
 * report is open updates it, and tells nobody again.
 */
export async function reportConversation(
  conversation: HydratedDocument<ConversationDoc>,
  { reason, note, block }: ReportConversationRequest,
): Promise<HydratedDocument<AccountReportDoc>> {
  const last = await Message.find({ conversationId: conversation._id, deletedAt: { $exists: false } })
    .sort({ _id: -1 })
    .limit(KEPT_MESSAGES);
  const messages = last.reverse().map((m) => ({
    senderType: m.senderType,
    preview: messagePreview(m),
    createdAt: m.createdAt,
  }));

  const existing = await AccountReport.findOne({ conversationId: conversation._id, status: "open" });
  let report: HydratedDocument<AccountReportDoc>;
  if (existing) {
    Object.assign(existing, { reason, note, messages });
    report = await existing.save();
  } else {
    report = await AccountReport.create({
      accountId: conversation.accountId,
      customerId: conversation.customerId,
      conversationId: conversation._id,
      reason,
      note,
      messages,
    });
    await enqueue({ name: "reportNotice", data: { reportId: String(report._id) }, id: `report-${report._id}` });
  }
  if (block) await setBlocked(conversation, true);
  return report;
}

/** Leaves an email for each platform admin about a new report. */
export async function notifyAdminsOfReport({ reportId }: { reportId: string }): Promise<void> {
  const report = await AccountReport.findById(reportId);
  if (!report) return;
  const account = await Account.findById(report.accountId).select("name");
  const recipients = await adminRecipients();
  // Inside the reportNotice job: if this can't be queued, that job is tried again.
  await enqueueOrThrow(
    ...recipients.map((recipient) => ({
      name: "reportEmail" as const,
      data: {
        ...recipient,
        accountName: account?.name ?? "?",
        reason: report.reason,
        note: report.note,
        link: `${env.webBaseUrl}/admin/reports`,
      },
      id: `report-email-${reportId}-${recipient.to}`,
    })),
  );
}

export async function presentReports(reports: HydratedDocument<AccountReportDoc>[]): Promise<AccountReportDto[]> {
  const accountIds = [...new Set(reports.map((r) => String(r.accountId)))];
  const [accounts, counts] = await Promise.all([
    Account.find({ _id: { $in: accountIds } }).select("name organizationId"),
    AccountReport.aggregate<{ _id: unknown; count: number }>([
      { $match: { accountId: { $in: reports.map((r) => r.accountId) }, status: "open" } },
      { $group: { _id: "$accountId", count: { $sum: 1 } } },
    ]),
  ]);
  const accountById = new Map(accounts.map((a) => [String(a._id), a]));
  const countById = new Map(counts.map((c) => [String(c._id), c.count]));
  return reports.map((r) => {
    const account = accountById.get(String(r.accountId));
    return {
      id: String(r._id),
      accountId: String(r.accountId),
      accountName: account?.name,
      organizationId: account?.organizationId ? String(account.organizationId) : undefined,
      reason: r.reason,
      note: r.note,
      messages: r.messages.map((m) => ({
        senderType: m.senderType,
        preview: m.preview,
        createdAt: m.createdAt.toISOString(),
      })),
      status: r.status,
      openReportsOfAccount: countById.get(String(r.accountId)),
      reviewedAt: r.reviewedAt?.toISOString(),
      createdAt: r.createdAt.toISOString(),
    };
  });
}
