/**
 * The Content-Security-Policy of the pages, built per request in `middleware.ts` because Next.js's own
 * inline scripts need a nonce. It is sent as `Content-Security-Policy-Report-Only` for now: browsers only
 * report what it would block (in the console), so a host missing here cannot break Clerk in production.
 * How to move it to enforcing is in apps/web/CLAUDE.md.
 */

/** Clerk's Frontend API host, which is inside the publishable key: `pk_<env>_<base64("host$")>`. */
export function clerkFrontendApi(publishableKey: string | undefined): string | null {
  const encoded = publishableKey?.split("_")[2];
  if (!encoded) return null;
  try {
    const host = atob(encoded).replace(/\$$/, "");
    return /^[a-z0-9.-]+$/i.test(host) ? host : null;
  } catch {
    return null;
  }
}

/** Object storage for attachments: presigned uploads (PUT) and downloads, on AWS S3 or Cloudflare R2. */
const STORAGE = ["https://*.amazonaws.com", "https://*.r2.cloudflarestorage.com"];
const CLERK = ["https://*.clerk.accounts.dev", "https://img.clerk.com"];
const TURNSTILE = "https://challenges.cloudflare.com";
const ABLY_HOSTS = ["*.ably.io", "*.ably.net", "*.ably-realtime.com"];

export interface PolicyOptions {
  nonce: string;
  /** `'sha256-…'` of the inline theme script (THEME_SCRIPT), which runs before React and has no nonce. */
  themeScriptHash: string;
  clerkHost: string | null;
  dev: boolean;
}

export function contentSecurityPolicy({ nonce, themeScriptHash, clerkHost, dev }: PolicyOptions): string {
  const clerk = clerkHost ? [`https://${clerkHost}`, ...CLERK] : CLERK;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'strict-dynamic' lets the scripts the page's own scripts load (Clerk, Ably, Turnstile) run; the hosts
    // are the fallback for browsers without it. React's dev build needs eval.
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      themeScriptHash,
      "'strict-dynamic'",
      ...clerk,
      "https://cdn.ably.com",
      TURNSTILE,
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    // React's style attributes and Clerk's components.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...clerk, ...STORAGE, "https://static.klipy.com"],
    "media-src": ["'self'", "data:", "blob:", ...STORAGE, "https://static.klipy.com"],
    // next/font serves the fonts from this origin.
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...clerk,
      "https://clerk-telemetry.com",
      "https://*.clerk-telemetry.com",
      ...ABLY_HOSTS.flatMap((host) => [`https://${host}`, `wss://${host}`]),
      ...STORAGE,
      "https://api.klipy.com",
      TURNSTILE,
      ...(dev ? ["ws:"] : []),
    ],
    "frame-src": ["'self'", TURNSTILE],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/** A random nonce for one response. */
export function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/** `'sha256-<base64>'` of an inline script, as CSP expects it. */
export async function scriptHash(source: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`;
}
