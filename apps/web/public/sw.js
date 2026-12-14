// Shows notifications when the site is closed or out of sight. It caches nothing.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const openWindows = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });
/** "/conversations/123" and "/c/conversations/123" belong to different inboxes. */
const isInInbox = (client, url) =>
  new URL(client.url).pathname.startsWith(url.slice(0, url.lastIndexOf("/")));
/** Safari cancels the subscription of sites that receive a push and show nothing. */
const mustShow = /^((?!chrome|chromium|android|firefox).)*safari/i.test(self.navigator.userAgent);

self.addEventListener("push", (event) => {
  const { title, body, data } = event.data.json();
  event.waitUntil(
    openWindows().then((windows) => {
      // Someone looking at their inbox already sees the message arrive.
      const seen = windows.some((w) => w.visibilityState === "visible" && isInInbox(w, data.url));
      if (seen && !mustShow) return undefined;
      return self.registration.showNotification(title, {
        body,
        data,
        tag: data.conversationId,
        renotify: true,
        icon: "/icon-192.png",
      });
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url } = event.notification.data;
  event.waitUntil(
    openWindows().then(async (windows) => {
      const inbox = windows.find((w) => isInInbox(w, url));
      if (!inbox) return self.clients.openWindow(url);
      // The page goes there by itself, without reloading.
      inbox.postMessage({ type: "open", url });
      return inbox.focus();
    }),
  );
});
