// Shows notifications when the site is closed or out of sight. It caches nothing.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const openWindows = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });
/** Every conversation, of an account or where the person is the customer, opens in the one inbox. */
const isInInbox = (client) => new URL(client.url).pathname.startsWith("/conversations");
/** Safari cancels the subscription of sites that receive a push and show nothing. */
const mustShow = /^((?!chrome|chromium|android|firefox).)*safari/i.test(self.navigator.userAgent);

/** What the push says. One that is empty or not JSON still shows something, as Safari requires. */
function readPush(event) {
  let payload;
  try {
    payload = event.data ? event.data.json() : null;
  } catch {
    payload = null;
  }
  const data = payload && typeof payload.data === "object" && payload.data ? payload.data : {};
  return {
    title: (payload && typeof payload.title === "string" && payload.title) || "Mensaju",
    body: payload && typeof payload.body === "string" ? payload.body : undefined,
    data,
  };
}

/** Only an address of this site: a push never sends the person elsewhere. */
const inboxUrl = (url) => (typeof url === "string" && /^\/(?!\/)/.test(url) ? url : "/conversations");

self.addEventListener("push", (event) => {
  const { title, body, data } = readPush(event);
  const tag = typeof data.conversationId === "string" ? data.conversationId : undefined;
  event.waitUntil(
    openWindows().then((windows) => {
      // Someone looking at their inbox already sees the message arrive.
      const seen = windows.some((w) => w.visibilityState === "visible" && isInInbox(w));
      if (seen && !mustShow) return undefined;
      return self.registration.showNotification(title, {
        body,
        data,
        // Renotifying needs a tag; without one each push is a notification of its own anyway.
        ...(tag ? { tag, renotify: true } : {}),
        icon: "/icon-192.png",
      });
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = inboxUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    openWindows().then(async (windows) => {
      const inbox = windows.find((w) => isInInbox(w));
      if (!inbox) return self.clients.openWindow(url);
      // The page goes there by itself, without reloading.
      inbox.postMessage({ type: "open", url });
      return inbox.focus();
    }),
  );
});
