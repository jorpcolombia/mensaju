import {
  Account,
  AccountAccess,
  AccountReport,
  ApiToken,
  BroadcastList,
  connectDb,
  Conversation,
  ConversationPreference,
  Customer,
  CustomerIdentifier,
  Message,
  Organization,
  OrganizationMember,
  Sticker,
  StickerFavorite,
  StickerPack,
  Webhook,
  WebhookDelivery,
} from "@messages/db";
import { env } from "./env.js";

/** Marks everything the suite creates; `cleanUp` deletes only what carries it. */
export const E2E_PREFIX = "E2E-";

/** Removes the suite's organizations and customers, including leftovers of interrupted runs. */
export async function cleanUp(): Promise<void> {
  await connectDb(env.mongoUri, env.mongoDbName);
  const prefix = new RegExp(`^${E2E_PREFIX}`);
  const organizationId = await Organization.find({ name: prefix }).distinct("_id");
  const accountId = await Account.find({
    $or: [{ organizationId: { $in: organizationId } }, { ownerType: "individual", name: prefix }],
  }).distinct("_id");
  const customerId = await CustomerIdentifier.find({ type: "govId", value: prefix }).distinct("customerId");
  const conversationId = await Conversation.find({ accountId: { $in: accountId } }).distinct("_id");

  await ConversationPreference.deleteMany({ conversationId: { $in: conversationId } });
  await Message.deleteMany({ accountId: { $in: accountId } });
  await Conversation.deleteMany({ accountId: { $in: accountId } });
  await ApiToken.deleteMany({ accountId: { $in: accountId } });
  const webhookId = await Webhook.find({ accountId: { $in: accountId } }).distinct("_id");
  await WebhookDelivery.deleteMany({ webhookId: { $in: webhookId } });
  await Webhook.deleteMany({ _id: { $in: webhookId } });
  await AccountReport.deleteMany({ accountId: { $in: accountId } });
  await BroadcastList.deleteMany({ accountId: { $in: accountId } });
  await AccountAccess.deleteMany({ accountId: { $in: accountId } });
  await Account.deleteMany({ _id: { $in: accountId } });
  await Sticker.deleteMany({ organizationId: { $in: organizationId } });
  await StickerPack.deleteMany({ organizationId: { $in: organizationId } });
  await StickerFavorite.deleteMany({ ownerType: "customer", ownerId: { $in: customerId } });
  await OrganizationMember.deleteMany({ organizationId: { $in: organizationId } });
  await Organization.deleteMany({ _id: { $in: organizationId } });
  await CustomerIdentifier.deleteMany({ customerId: { $in: customerId } });
  await Customer.deleteMany({ _id: { $in: customerId } });
}

/** What a platform admin would do: the free plan of the suite's organizations allows a single account. */
export async function setPremium(name: string): Promise<void> {
  await connectDb(env.mongoUri, env.mongoDbName);
  await Organization.updateOne({ name }, { plan: "premium" });
}

/**
 * A report as a customer would leave it, written straight to the database: reporting from the web
 * emails the platform admins, and the suite sends no real email.
 */
export async function addReport(accountName: string, customerId: string): Promise<void> {
  await connectDb(env.mongoUri, env.mongoDbName);
  const account = await Account.findOne({ name: accountName }).orFail();
  const conversation = await Conversation.findOne({ accountId: account._id, customerId }).orFail();
  await AccountReport.create({
    accountId: account._id,
    customerId,
    conversationId: conversation._id,
    reason: "spam",
    note: `${E2E_PREFIX}No pedí estos mensajes`,
    messages: [{ senderType: "agent", preview: "Hola, tu pedido ya salió.", createdAt: new Date() }],
  });
}

/** `connectDb` connects once per process, so only disconnect when the suite is over. */
export async function disconnect(): Promise<void> {
  await (await connectDb(env.mongoUri, env.mongoDbName)).disconnect();
}
