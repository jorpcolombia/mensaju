import {
  Account,
  AccountReport,
  BroadcastList,
  Conversation,
  ConversationPreference,
  Customer,
  CustomerIdentifier,
  Device,
  Message,
  StarredMessage,
  ScheduledMessage,
  ConversationNote,
  LinkVisit,
  StickerFavorite,
} from "@messages/db";
import type { CustomerDataExport } from "@messages/shared-types";
import { Types } from "mongoose";
import { enqueueOrThrow } from "./jobs.js";
import { toLinkVisitDto } from "./linkVisits.js";
import { redis } from "./redis.js";
import { deleteObject, presignDownload } from "./s3.js";

// What a person can do with what Mensaju keeps about them as a customer (Colombia's Ley 1581 of
// 2012): download it all, and delete it all. Deleting takes their conversations away from the
// accounts too: what was written to them is also their data.

/** Customer sessions last 30 days; a deleted customer's are refused for that long. */
const SESSION_DAYS = 31;
const deletedKey = (customerId: string) => `customer:deleted:${customerId}`;

/** Whether the customer of a session deleted their data, which ends every session they had. */
export async function isCustomerDeleted(customerId: string): Promise<boolean> {
  return Boolean(await redis.get(deletedKey(customerId)));
}

/** Download links in an export last this long. */
const LINK_SECONDS = 24 * 60 * 60;

export async function exportCustomerData(customerId: string): Promise<CustomerDataExport> {
  const customer = await Customer.findById(customerId);
  if (!customer) throw new Error("customer_not_found");
  const [identifiers, conversations, reports] = await Promise.all([
    CustomerIdentifier.find({ customerId }),
    Conversation.find({ customerId }).sort({ createdAt: 1 }),
    AccountReport.find({ customerId }).sort({ createdAt: 1 }),
  ]);
  const accounts = await Account.find({
    _id: { $in: [...conversations.map((c) => c.accountId), ...reports.map((r) => r.accountId)] },
  }).select("name");
  const accountName = (id: Types.ObjectId) => accounts.find((a) => a._id.equals(id))?.name ?? "?";

  const threads: CustomerDataExport["conversations"] = [];
  for (const conversation of conversations) {
    const [messages, visits] = await Promise.all([
      Message.find({ conversationId: conversation._id }).sort({ _id: 1 }),
      LinkVisit.find({ conversationId: conversation._id }).sort({ _id: 1 }),
    ]);
    threads.push({
      account: accountName(conversation.accountId),
      startedAt: conversation.createdAt.toISOString(),
      requestPending: Boolean(conversation.requestedAt),
      blocked: Boolean(conversation.blockedAt),
      linkVisits: visits.length
        ? visits.map(toLinkVisitDto).map(({ link, text, utm, createdAt }) => ({ link, text, utm, createdAt }))
        : undefined,
      messages: await Promise.all(
        messages.map(async (m) => ({
          from: m.senderType === "customer" ? ("you" as const) : ("account" as const),
          // A message deleted for everyone has nothing left to give.
          text: m.deletedAt ? undefined : m.text,
          sticker: m.deletedAt ? undefined : m.sticker?.label,
          location: m.deletedAt || !m.location
            ? undefined
            : { latitude: m.location.latitude, longitude: m.location.longitude, name: m.location.name, address: m.location.address },
          contact: m.deletedAt || !m.contact
            ? undefined
            : { name: m.contact.name, phones: [...m.contact.phones], emails: [...m.contact.emails] },
          // A view-once file is not handed out again.
          attachments: m.deletedAt || m.viewOnce
            ? []
            : await Promise.all(
                m.attachments.map(async (a) => ({
                  type: a.type,
                  fileName: a.fileName,
                  mimeType: a.mimeType,
                  sizeBytes: a.sizeBytes,
                  transcript: a.transcript,
                  url: await presignDownload(a.s3Key, { fileName: a.fileName, expiresInSeconds: LINK_SECONDS }).catch(
                    () => undefined,
                  ),
                })),
              ),
          createdAt: m.createdAt.toISOString(),
          editedAt: m.editedAt?.toISOString(),
          deleted: m.deletedAt ? true : undefined,
        })),
      ),
    });
  }

  return {
    exportedAt: new Date().toISOString(),
    customer: {
      id: String(customer._id),
      displayName: customer.displayName,
      language: customer.language,
      identifiers: identifiers.map((i) => ({ type: i.type, value: i.value })),
      signInMethods: [...new Set(customer.authProviders.map((p) => p.provider))],
      createdAt: customer.createdAt.toISOString(),
      lastLoginAt: customer.lastLoginAt?.toISOString(),
    },
    conversations: threads,
    reports: reports.map((r) => ({
      account: accountName(r.accountId),
      reason: r.reason,
      note: r.note,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/**
 * Deletes the customer at once (their phone, email, devices and sessions stop being theirs), and
 * leaves their conversations to be removed by the queue. Reports they made stay, without them, as
 * evidence against the account.
 */
export async function deleteCustomer(customerId: string): Promise<void> {
  const owner = { ownerType: "customer" as const, ownerId: new Types.ObjectId(customerId) };
  const conversations = await Conversation.find({ customerId }).select("_id");
  // Queued first: if the queue is down the request fails with nothing deleted, and can be tried
  // again (after deleting, their session no longer works). Each job is safe to run twice.
  await enqueueOrThrow(
    ...conversations.map((c) => ({
      name: "deleteConversationData" as const,
      data: { conversationId: String(c._id) },
      id: `delete-conversation-${c._id}`,
    })),
  );
  await redis.set(deletedKey(customerId), "1", "EX", SESSION_DAYS * 24 * 60 * 60);
  await Promise.all([
    CustomerIdentifier.deleteMany({ customerId }),
    Device.deleteMany(owner),
    ConversationPreference.deleteMany(owner),
    StickerFavorite.deleteMany(owner),
    StarredMessage.deleteMany(owner),
    AccountReport.updateMany({ customerId }, { $unset: { customerId: 1, conversationId: 1 } }),
    // Their number stops showing at once; the conversations themselves go later.
    Conversation.updateMany({ customerId }, { $unset: { customerPhone: 1 } }),
  ]);
  await Customer.deleteOne({ _id: customerId });
}

/** Files first, then messages, then the thread: safe to run again if it stops halfway. */
export async function deleteConversationData(conversationId: string): Promise<void> {
  const messages = await Message.find({ conversationId }).select("attachments.s3Key");
  const keys = messages.flatMap((m) => m.attachments.map((a) => a.s3Key));
  for (const key of keys) await deleteObject(key);
  await Message.deleteMany({ conversationId });
  await ConversationPreference.deleteMany({ conversationId });
  await StarredMessage.deleteMany({ conversationId });
  await ConversationNote.deleteMany({ conversationId });
  await ScheduledMessage.deleteMany({ conversationId });
  await LinkVisit.deleteMany({ conversationId });
  await BroadcastList.updateMany({ conversationIds: conversationId }, { $pull: { conversationIds: conversationId } });
  await Conversation.deleteOne({ _id: conversationId });
}
