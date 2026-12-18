import { API_BASE_URL } from "./api";

// Ably's browser UMD bundle isn't webpack/SWC-friendly under Next.js's
// client-component build (a known upstream parse issue in recent ably-js
// releases), so we load it from Ably's CDN at runtime instead of bundling
// the npm package — this is also Ably's own documented approach for plain
// browser usage. The exact version is pinned and checked (Subresource Integrity), so a change on the CDN
// can't run in our pages; how to move to a newer one is in apps/web/CLAUDE.md.
const ABLY_CDN_URL = "https://cdn.ably.com/lib/ably.min-3.3.0.js";
const ABLY_SRI = "sha384-hFyDrEjj2ztWwUZiLBx6nrlRfTQXepgMSrAZtSIEdgyRuEPV9yOSh7Oc/9XwMWqa";

declare global {
  interface Window {
    AblyPubSub?: {
      createClient(options: unknown): AblyRealtimeInstance;
    };
  }
}

export interface AblyChannel {
  subscribe(event: string, callback: (message: { data: unknown }) => void): void;
  /** `resumed` is false when messages may have been missed since the last time it was attached. */
  on(event: "attached", callback: (change: { resumed: boolean }) => void): void;
  /** Who has the conversation open. */
  presence: {
    enter(): Promise<void>;
    leave(): Promise<void>;
    get(): Promise<{ clientId: string }[]>;
    subscribe(callback: () => void): Promise<void>;
  };
}

export interface AblyRealtimeInstance {
  channels: { get(name: string): AblyChannel };
  connection: { on(event: "connected", callback: () => void): void };
  close(): void;
}

let sdkPromise: Promise<void> | null = null;

function loadAblySdk(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Ably SDK can only load in the browser"));
  }
  if (window.AblyPubSub) return Promise.resolve();
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = ABLY_CDN_URL;
      script.integrity = ABLY_SRI;
      script.crossOrigin = "anonymous";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        // Let the next attempt try again instead of failing forever.
        sdkPromise = null;
        script.remove();
        reject(new Error("Failed to load Ably SDK"));
      };
      document.head.appendChild(script);
    });
  }
  return sdkPromise;
}

/**
 * Creates an Ably Realtime client that authenticates via our backend's
 * POST /ably/token (plan §4) instead of holding an API key client-side. It can only listen to
 * `conversationId` or, when null, to the notifications of every conversation.
 */
export async function createAblyClient(
  getToken: () => Promise<string | null>,
  conversationId: string | null,
): Promise<AblyRealtimeInstance> {
  await loadAblySdk();
  return window.AblyPubSub!.createClient({
    authCallback: async (_params: unknown, callback: (err: unknown, token: unknown) => void) => {
      try {
        const token = await getToken();
        const res = await fetch(`${API_BASE_URL}/ably/token`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ conversationId }),
        });
        if (!res.ok) throw new Error(`Ably token request failed: ${res.status}`);
        const tokenRequest = await res.json();
        callback(null, tokenRequest);
      } catch (err) {
        callback((err as Error).message, null);
      }
    },
  });
}
