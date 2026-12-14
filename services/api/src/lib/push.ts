import { ConversationPreference, Device } from "@messages/db";
import type { HydratedDocument } from "mongoose";
import type { AccountDoc } from "@messages/db";
import { listUserIdsWithReadAccess } from "./accessControl.js";
import type { Types } from "mongoose";
import { enqueue } from "./jobs.js";
import { InvalidPushTokenError } from "./pushErrors.js";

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
    console.log(`[push:${device.platform}] ${device.token.slice(0, 8)}…`);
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

/** One job per device, so that trying one again does not repeat the notification on the others. */
async function queueForDevices(filter: Record<string, unknown>, messageId: string, payload: PushPayload) {
  const devices = await Device.find(filter).select("_id");
  await enqueue(
    ...devices.map((d) => ({
      name: "push" as const,
      data: { deviceId: String(d._id), payload },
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
  payload: PushPayload,
) {
  if ((await mutedBy(payload.data.conversationId)).has(String(customerId))) return;
  await queueForDevices({ ownerType: "customer", ownerId: customerId }, messageId, payload);
}

/** Notifies every user who may read the account's messages. */
export async function pushToAccountStaff(
  account: HydratedDocument<AccountDoc>,
  messageId: string,
  payload: PushPayload,
) {
  const muted = await mutedBy(payload.data.conversationId);
  const userIds = (await listUserIdsWithReadAccess(account)).filter((id) => !muted.has(id));
  if (userIds.length === 0) return;
  await queueForDevices({ ownerType: "user", ownerId: { $in: userIds } }, messageId, payload);
}
