import { Account, Conversation, Message, type AutoRepliesDoc } from "@messages/db";
import type { Types } from "mongoose";
import {
  AWAY_EVERY_MS,
  GREETING_AFTER_MS,
  PLAN_TIME_ZONE,
  type AutoReplies,
  type BusinessHours,
} from "@messages/shared-types";
import { getApprovalStatus, isBlockedStatus } from "./accessControl.js";
import { storeMessage } from "./messageDelivery.js";

/** What an account answers on its own, with what it has never set filled in. */
export function toAutoReplies(doc?: AutoRepliesDoc): AutoReplies {
  return {
    greeting: { enabled: doc?.greeting?.enabled ?? false, text: doc?.greeting?.text ?? "" },
    away: { enabled: doc?.away?.enabled ?? false, text: doc?.away?.text ?? "" },
    hours: (doc?.hours ?? []).map(({ day, from, to }) => ({ day, from, to })),
  };
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** The weekday and "HH:MM" of a moment in a time zone. */
export function localTime(at: Date, timeZone: string): { day: number; time: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { day: WEEKDAYS[part("weekday")] ?? 0, time: `${part("hour")}:${part("minute")}` };
}

/** Whether the team answers at that moment. With no hours set it never does. */
export function isOpen(hours: BusinessHours[], timeZone: string, at: Date): boolean {
  const { day, time } = localTime(at, timeZone);
  return hours.some((h) => h.day === day && h.from <= time && time < h.to);
}

/** Sends the account's own message into a conversation: not counted in the plan, never from a person. */
async function sendOwn(
  conversation: Parameters<typeof storeMessage>[0],
  account: { _id: Types.ObjectId },
  text: string,
  clientId: string,
) {
  await storeMessage(conversation, {
    senderType: "agent",
    senderId: account._id,
    viaApiToken: false,
    text,
    automated: true,
    clientId,
  });
}

/**
 * Answers a customer's message with the account's greeting and away message, when they apply.
 * Safe to repeat: each goes out once per message, and the conversation is claimed before sending.
 */
export async function sendAutoReplies(messageId: string): Promise<void> {
  const message = await Message.findById(messageId);
  if (!message || message.senderType !== "customer" || message.deletedAt) return;
  const account = await Account.findById(message.accountId);
  const rules = account?.autoReplies && toAutoReplies(account.autoReplies);
  if (!account || !rules || (!rules.greeting.enabled && !rules.away.enabled)) return;
  if (isBlockedStatus(await getApprovalStatus(account))) return;
  const conversation = await Conversation.findById(message.conversationId);
  if (!conversation || conversation.blockedAt) return;
  const at = message.createdAt;

  if (rules.greeting.enabled && rules.greeting.text.trim()) {
    const clientId = `auto-greeting-${messageId}`;
    const quiet = !(await Message.exists({
      conversationId: conversation._id,
      _id: { $lt: message._id },
      createdAt: { $gte: new Date(at.getTime() - GREETING_AFTER_MS) },
    }));
    const claimed =
      quiet &&
      (await Conversation.updateOne(
        {
          _id: conversation._id,
          // Or already by this same message: a try that failed after claiming it sends it again.
          $or: [
            { greetedAt: { $exists: false } },
            { greetedAt: { $lt: new Date(at.getTime() - GREETING_AFTER_MS) } },
            { greetedAt: at },
          ],
        },
        { greetedAt: at },
      )).matchedCount > 0;
    const already = await Message.exists({ senderId: account._id, clientId });
    if (claimed && !already) await sendOwn(conversation, account, rules.greeting.text, clientId);
  }

  if (rules.away.enabled && rules.away.text.trim() && !isOpen(rules.hours, account.timeZone ?? PLAN_TIME_ZONE, at)) {
    const clientId = `auto-away-${messageId}`;
    const claimed =
      (await Conversation.updateOne(
        {
          _id: conversation._id,
          // Or already by this same message: a try that failed after claiming it sends it again.
          $or: [
            { awayRepliedAt: { $exists: false } },
            { awayRepliedAt: { $lt: new Date(at.getTime() - AWAY_EVERY_MS) } },
            { awayRepliedAt: at },
          ],
        },
        { awayRepliedAt: at },
      )).matchedCount > 0;
    const already = await Message.exists({ senderId: account._id, clientId });
    if (claimed && !already) {
      const fresh = await Conversation.findById(conversation._id);
      if (fresh) await sendOwn(fresh, account, rules.away.text, clientId);
    }
  }
}

/** Saves what changed of an account's own replies and answers all of them. */
export async function updateAutoReplies(
  account: InstanceType<typeof Account>,
  change: Partial<AutoReplies>,
): Promise<AutoReplies> {
  const next = { ...toAutoReplies(account.autoReplies), ...change };
  account.autoReplies = next;
  await account.save();
  return toAutoReplies(account.autoReplies);
}
