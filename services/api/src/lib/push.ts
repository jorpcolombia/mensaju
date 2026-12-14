import { ConversationPreference, Device } from "@messages/db";
import type { HydratedDocument } from "mongoose";
import type { AccountDoc } from "@messages/db";
import { listUserIdsWithReadAccess } from "./accessControl.js";
import type { Types } from "mongoose";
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

async function sendToDevices(
  filter: Record<string, unknown>,
  payload: PushPayload,
): Promise<void> {
  const devices = await Device.find(filter);
  await Promise.allSettled(
    devices.map(async (d) => {
      try {
        await transport.send({ platform: d.platform, token: d.token, keys: d.keys }, payload);
      } catch (err) {
        if (err instanceof InvalidPushTokenError) {
          // The provider says this token is dead (app uninstalled or token rotated).
          await Device.deleteOne({ _id: d._id });
        } else {
          console.error("[push] send failed", err);
        }
      }
    }),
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

export async function pushToCustomer(customerId: Types.ObjectId | string, payload: PushPayload) {
  if ((await mutedBy(payload.data.conversationId)).has(String(customerId))) return;
  await sendToDevices({ ownerType: "customer", ownerId: customerId }, payload);
}

/** Notifies every user who may read the account's messages. */
export async function pushToAccountStaff(
  account: HydratedDocument<AccountDoc>,
  payload: PushPayload,
) {
  const muted = await mutedBy(payload.data.conversationId);
  const userIds = (await listUserIdsWithReadAccess(account)).filter((id) => !muted.has(id));
  if (userIds.length === 0) return;
  await sendToDevices({ ownerType: "user", ownerId: { $in: userIds } }, payload);
}
