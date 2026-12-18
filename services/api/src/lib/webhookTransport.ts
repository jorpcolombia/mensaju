import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import https from "node:https";
import http from "node:http";
import { BlockList, isIP } from "node:net";

// Webhook addresses are written by customers of the platform, so a delivery must never reach our
// own network: only public addresses, checked when the connection is made (after DNS, so a name
// that later points inside is refused too), and no redirects.

const PRIVATE = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  PRIVATE.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["::", 128],
  ["::1", 128],
  // Ways of writing or reaching an IPv4 address through IPv6, which could lead back inside:
  // IPv4-compatible (::a.b.c.d), NAT64 (well-known and local-use prefixes), 6to4 and Teredo.
  ["::", 96],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["2002::", 16],
  ["2001::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  PRIVATE.addSubnet(net, prefix, "ipv6");
}

/** Whether an IP address is one a webhook may not reach. */
export function isPrivateAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return PRIVATE.check(address, "ipv4");
  if (family === 6) {
    // IPv4 written as IPv6 (::ffff:10.0.0.1) is still that IPv4 address.
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
    if (mapped) return PRIVATE.check(mapped, "ipv4");
    return PRIVATE.check(address, "ipv6");
  }
  return true;
}

/** Why a URL can't be a webhook, or null when it can. Checked when it is saved; delivery checks the IP again. */
export function webhookUrlProblem(raw: string, { allowHttp = false } = {}): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "invalid_url";
  }
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) return "https_required";
  if (url.username || url.password) return "invalid_url";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) return "private_address";
  if (isIP(host) && isPrivateAddress(host)) return "private_address";
  return null;
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/** DNS lookup that refuses names pointing at private addresses. */
function publicLookup(hostname: string, options: object, callback: LookupCallback): void {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, []);
    const list = addresses as LookupAddress[];
    if (!list.length || list.some((a) => isPrivateAddress(a.address))) {
      return callback(Object.assign(new Error("private_address"), { code: "EPRIVATE" }), []);
    }
    if ((options as { all?: boolean }).all) return callback(null, list);
    callback(null, list[0]!.address, list[0]!.family);
  });
}

export interface WebhookResult {
  statusCode?: number;
  error?: string;
}

const TIMEOUT_MS = 10_000;

/** Posts a delivery. Never follows redirects; reads at most a little of the answer. */
export function postWebhook(url: string, body: string, headers: Record<string, string>): Promise<WebhookResult> {
  return new Promise((resolve) => {
    let target: URL;
    try {
      target = new URL(url);
    } catch {
      return resolve({ error: "invalid_url" });
    }
    const host = target.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && isPrivateAddress(host)) return resolve({ error: "private_address" });
    const client = target.protocol === "https:" ? https : http;
    const req = client.request(
      target,
      {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) },
        lookup: publicLookup as never,
        timeout: TIMEOUT_MS,
      },
      (res) => {
        let read = 0;
        res.on("data", (chunk: Buffer) => {
          read += chunk.length;
          if (read > 64 * 1024) res.destroy();
        });
        res.on("end", () => resolve({ statusCode: res.statusCode }));
        res.on("close", () => resolve({ statusCode: res.statusCode }));
        res.on("error", () => resolve({ statusCode: res.statusCode }));
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (err) => resolve({ error: (err as NodeJS.ErrnoException).code === "EPRIVATE" ? "private_address" : err.message.slice(0, 200) }));
    req.end(body);
  });
}

export interface PublicPage {
  statusCode: number;
  contentType: string;
  body: Buffer;
  /** Where it ended up, after the redirects. */
  url: string;
}

const MAX_REDIRECTS = 3;

/**
 * Reads a page or picture of the public internet, for a link preview. Like the webhooks, it never
 * reaches our own network: each redirect is checked again, and it reads at most `maxBytes`.
 */
export async function fetchPublic(
  url: string,
  { maxBytes, accept }: { maxBytes: number; accept: string },
): Promise<PublicPage | null> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (webhookUrlProblem(current, { allowHttp: true })) return null;
    const result = await getOnce(current, maxBytes, accept);
    if (!result) return null;
    if (result.location && result.statusCode >= 300 && result.statusCode < 400) {
      try {
        current = new URL(result.location, current).toString();
      } catch {
        return null;
      }
      continue;
    }
    return { statusCode: result.statusCode, contentType: result.contentType, body: result.body, url: current };
  }
  return null;
}

function getOnce(
  url: string,
  maxBytes: number,
  accept: string,
): Promise<{ statusCode: number; contentType: string; body: Buffer; location?: string } | null> {
  return new Promise((resolve) => {
    const target = new URL(url);
    const client = target.protocol === "https:" ? https : http;
    const req = client.request(
      target,
      {
        method: "GET",
        headers: { Accept: accept, "User-Agent": "Mozilla/5.0 (compatible; MensajuBot/1.0; link preview)" },
        lookup: publicLookup as never,
        timeout: TIMEOUT_MS,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let read = 0;
        const done = () =>
          resolve({
            statusCode: res.statusCode ?? 0,
            contentType: String(res.headers["content-type"] ?? ""),
            body: Buffer.concat(chunks),
            location: res.headers.location,
          });
        res.on("data", (chunk: Buffer) => {
          read += chunk.length;
          // Enough of a page for its <head>; a picture that does not fit is left out.
          if (read > maxBytes) {
            chunks.push(chunk.subarray(0, Math.max(0, maxBytes - (read - chunk.length))));
            res.destroy();
            return done();
          }
          chunks.push(chunk);
        });
        res.on("end", done);
        res.on("error", () => resolve(null));
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", () => resolve(null));
    req.end();
  });
}
