import type { RegisterDeviceRequest, WebPushKeyResponse } from "@messages/shared-types";
import { useEffect, useRef } from "react";
import { apiFetch } from "./api";

type GetToken = () => Promise<string | null>;
/** One browser can have both sessions; its notifications belong to the last one that turned them on. */
export type NotificationOwner = "staff" | "customer";

const OWNER_KEY = "messages.notifications";

export function notificationsOwner(): NotificationOwner | null {
  try {
    return window.localStorage.getItem(OWNER_KEY) as NotificationOwner | null;
  } catch {
    return null;
  }
}

/** `install`: an iPhone only allows them once the site is on its home screen. */
export type NotificationState = "unsupported" | "install" | "ask" | "on" | "blocked";

export function notificationState(): NotificationState {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
    return apple && !window.matchMedia("(display-mode: standalone)").matches ? "install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" ? "on" : "ask";
}

function toBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const text = atob(base64Url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}

/**
 * Subscribes this browser and tells the API where to send. Only asks the person for permission the
 * first time, so it must then run from a click.
 */
export async function turnOnNotifications(
  owner: NotificationOwner,
  getToken: GetToken,
): Promise<NotificationState> {
  if ((await Notification.requestPermission()) !== "granted") return notificationState();
  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const token = await getToken();
  const { publicKey } = await apiFetch<WebPushKeyResponse>("/devices/web-push-key", token);
  const options = { userVisibleOnly: true, applicationServerKey: toBytes(publicKey) };
  let subscription;
  try {
    subscription = await registration.pushManager.subscribe(options);
  } catch {
    // Subscribed with the key of another environment: start over.
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    subscription = await registration.pushManager.subscribe(options);
  }
  const { p256dh, auth } = subscription.toJSON().keys!;
  const body: RegisterDeviceRequest = {
    platform: "web",
    token: subscription.endpoint,
    keys: { p256dh: p256dh!, auth: auth! },
  };
  await apiFetch("/devices/register", token, { method: "POST", body: JSON.stringify(body) });
  window.localStorage.setItem(OWNER_KEY, owner);
  return "on";
}

/** On signing out: the address stops working, so nothing else reaches this browser. */
export async function turnOffNotifications(owner: NotificationOwner): Promise<void> {
  try {
    if (window.localStorage.getItem(OWNER_KEY) !== owner) return;
    window.localStorage.removeItem(OWNER_KEY);
    const registration = await navigator.serviceWorker.getRegistration();
    await (await registration?.pushManager.getSubscription())?.unsubscribe();
  } catch {
    // Storage or push can be unavailable; then there was nothing to turn off.
  }
}

/** The notifications of a conversation that is now being read. */
export async function clearNotifications(conversationId: string): Promise<void> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const shown = await registration?.getNotifications({ tag: conversationId });
    shown?.forEach((n) => n.close());
  } catch {
    // Not every browser can list them.
  }
}

let audio: AudioContext | undefined;

/** Two short notes. Silent until the person has touched the page, as browsers require. */
export async function playMessageSound(): Promise<void> {
  // With the page out of sight, the system notification brings its own.
  if (document.visibilityState === "hidden" && notificationState() === "on") return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 200))]);
    if (audio.state !== "running") return;
    [660, 880].forEach((frequency, i) => {
      const start = audio!.currentTime + i * 0.11;
      const note = audio!.createOscillator();
      const volume = audio!.createGain();
      note.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.12, start + 0.015);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      note.connect(volume).connect(audio!.destination);
      note.start(start);
      note.stop(start + 0.24);
    });
  } catch {
    // No sound on this device.
  }
}

/**
 * Shows how many messages wait in the tab's title and, when installed, on the app's icon. `null`
 * while it is not known.
 */
export function useUnreadBadge(known: number | null): void {
  const last = useRef(0);
  last.current = known ?? last.current;
  const count = last.current;
  useEffect(() => {
    const prefix = count ? `(${count > 99 ? "99+" : count}) ` : "";
    const apply = () => {
      const title = prefix + document.title.replace(/^\(\d+\+?\) /, "");
      if (title !== document.title) document.title = title;
    };
    apply();
    // Next.js writes the title again when the page changes.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    void (count ? navigator.setAppBadge?.(count) : navigator.clearAppBadge?.())?.catch(() => {});
    return () => {
      observer.disconnect();
      document.title = document.title.replace(/^\(\d+\+?\) /, "");
    };
  }, [count]);
}
