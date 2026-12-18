import { ConversationPreference, Customer, Device, User } from "@messages/db";
import { DEFAULT_LANGUAGE, type Language } from "@messages/shared-types";
import type { HydratedDocument } from "mongoose";
import type { AccountDoc } from "@messages/db";
import { listUserIdsWithReadAccess } from "./accessControl.js";
import type { Types } from "mongoose";
import { enqueueOrThrow } from "./jobs.js";
import { InvalidPushTokenError } from "./pushErrors.js";
import { logger } from "./logger.js";

export interface PushPayload {
  title: string;
  body: string;
  data: {
    conversationId: string;
    /** Where the conversation is in the web app. */
    url: string;
  };
}

export interface PushDevice {
  platform: "ios" | "android" | "web";
  token: string;
  keys?: { p256dh: string; auth: string };
}

/** How a notification reaches a device; see `createPushTransport`. */
export interface PushTransport {
  send(device: PushDevice, payload: PushPayload): Promise<void>;
}

/** Stands in for a provider with no credentials. The content of messages stays out of the logs. */
export class LoggingPushTransport implements PushTransport {
  async send(device: PushDevice) {
    logger.info({ platform: device.platform, token: `${device.token.slice(0, 8)}…` }, "push (not sent: no transport)");
  }
}

let transport: PushTransport = new LoggingPushTransport();

export function setPushTransport(next: PushTransport): void {
  transport = next;
}

/** Sends a notification to one device, and forgets the device if it is gone. */
export async function pushToDevice(deviceId: string, payload: PushPayload): Promise<void> {
  const device = await Device.findById(deviceId);
  if (!device) return;
  try {
    await transport.send({ platform: device.platform, token: device.token, keys: device.keys }, payload);
  } catch (err) {
    if (!(err instanceof InvalidPushTokenError)) throw err;
    // The provider says this token is dead (app uninstalled or token rotated).
    await Device.deleteOne({ _id: device._id });
  }
}

/** A notification about a conversation, written in the language of whoever gets it. */
export interface MessageNotice {
  conversationId: string;
  url: string;
  title(language: Language): string;
  body(language: Language): string;
}

/** One job per device, so that trying one again does not repeat the notification on the others. */
async function queueForDevices(
  ownerType: "customer" | "user",
  ownerIds: (Types.ObjectId | string)[],
  messageId: string,
  { conversationId, url, title, body }: MessageNotice,
) {
  const devices = await Device.find({ ownerType, ownerId: { $in: ownerIds } }).select("ownerId");
  if (!devices.length) return;
  const byId = { _id: { $in: devices.map((d) => d.ownerId) } };
  const owners =
    ownerType === "user" ? await User.find(byId).select("language") : await Customer.find(byId).select("language");
  const languages = new Map(owners.map((owner) => [String(owner._id), owner.language]));
  const payload = (ownerId: unknown): PushPayload => {
    const language = languages.get(String(ownerId)) ?? DEFAULT_LANGUAGE;
    return { title: title(language), body: body(language), data: { conversationId, url } };
  };
  // Inside the messageNotification job: if this can't be queued, that job is tried again.
  await enqueueOrThrow(
    ...devices.map((d) => ({
      name: "push" as const,
      data: { deviceId: String(d._id), payload: payload(d.ownerId) },
      id: `push-${messageId}-${d._id}`,
    })),
  );
}

/** Those who muted or archived this conversation. */
async function mutedBy(conversationId: string): Promise<Set<string>> {
  const muted = await ConversationPreference.find({
    conversationId,
    $or: [{ muted: true }, { archived: true }],
  }).select("ownerId");
  return new Set(muted.map((p) => String(p.ownerId)));
}

export async function pushToCustomer(
  customerId: Types.ObjectId | string,
  messageId: string,
  notice: MessageNotice,
) {
  if ((await mutedBy(notice.conversationId)).has(String(customerId))) return;
  await queueForDevices("customer", [customerId], messageId, notice);
  // Someone signed in with Clerk sees what is written to them in their team inbox (the Android app, the
  // web), and their phone is registered to that user: it is told too.
  const customer = await Customer.findById(customerId).select("authProviders");
  const clerkIds = customer?.authProviders.filter((p) => p.provider === "clerk").map((p) => p.providerUserId) ?? [];
  if (!clerkIds.length) return;
  const users = await User.find({ clerkUserId: { $in: clerkIds } }).select("_id");
  if (users.length) await queueForDevices("user", users.map((u) => u._id), messageId, notice);
}

/** Notifies some users of the team, whatever they muted: they were called by name. */
export async function pushToUsers(userIds: string[], noticeId: string, notice: MessageNotice) {
  await queueForDevices("user", userIds, noticeId, notice);
}

/** Notifies every user who may read the account's messages. */
export async function pushToAccountStaff(
  account: HydratedDocument<AccountDoc>,
  messageId: string,
  notice: MessageNotice,
) {
  const muted = await mutedBy(notice.conversationId);
  const userIds = (await listUserIdsWithReadAccess(account)).filter((id) => !muted.has(id));
  await queueForDevices("user", userIds, messageId, notice);
}
