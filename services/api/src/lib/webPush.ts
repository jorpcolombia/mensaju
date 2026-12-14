import { Setting } from "@messages/db";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { env } from "../env.js";
import type { PushPayload } from "./push.js";
import { InvalidPushTokenError } from "./pushErrors.js";

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

const SETTING_ID = "webPushKeys";
let keysPromise: Promise<VapidKeys> | undefined;

/**
 * The pair that identifies this service before browsers' push services. Made the first time it is
 * needed and kept in the database: changing it would silence every browser already subscribed.
 */
export function webPushKeys(): Promise<VapidKeys> {
  keysPromise ??= Setting.findByIdAndUpdate(
    SETTING_ID,
    { $setOnInsert: { value: generateVAPIDKeys() } },
    { upsert: true, new: true },
  )
    .then((setting) => setting.value as VapidKeys)
    .catch((err: unknown) => {
      keysPromise = undefined;
      throw err;
    });
  return keysPromise;
}

const PUSH_SERVICES = [
  /^fcm\.googleapis\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.push\.apple\.com$/,
  /\.notify\.windows\.com$/,
];

/** We send requests to this address, so it can only be that of a known push service. */
export function isPushServiceUrl(url: string): boolean {
  try {
    const { protocol, hostname, port } = new URL(url);
    return protocol === "https:" && !port && PUSH_SERVICES.some((host) => host.test(hostname));
  } catch {
    return false;
  }
}

export async function sendWebPush(
  endpoint: string,
  keys: { p256dh: string; auth: string },
  payload: PushPayload,
): Promise<void> {
  const { publicKey, privateKey } = await webPushKeys();
  // Push services want a way to reach whoever sends, and do not accept http.
  const subject = env.webBaseUrl.startsWith("https:") ? env.webBaseUrl : "mailto:dev@example.com";
  try {
    await sendNotification({ endpoint, keys }, JSON.stringify(payload), {
      vapidDetails: { subject, publicKey, privateKey },
      TTL: 24 * 60 * 60,
      urgency: "high",
      timeout: 10_000,
    });
  } catch (err) {
    const { statusCode } = err as { statusCode?: number };
    if (statusCode === 404 || statusCode === 410) throw new InvalidPushTokenError("gone");
    throw err;
  }
}
