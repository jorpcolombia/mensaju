import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { hasText } from "./errors";

/**
 * Every error code the API can answer with must have its text in lib/errors.ts, or people read the
 * generic "something failed". The codes are found in services/api/src as the API writes them:
 * `new HttpError(409, "code")`, `{ error: "code" }`, and zod's `message: "code"` or `.refine(check, "code")`.
 */
const API_SRC = fileURLToPath(new URL("../../../services/api/src", import.meta.url));

/** Codes that never reach a page of the web, each with why. */
const NOT_FOR_THE_WEB: Record<string, string> = {
  // Only an account's server (API token), the MCP server, the Android app or the providers' webhooks get these.
  too_many_searches: "MCP inbox search",
  open_in_app: "view-once with an API token",
  length_required: "file upload by API token",
  file_not_found: "file sent by id, API token",
  invalid_file_id: "file sent by id, API token",
  photo_of_the_owner: "/account route of API tokens",
  invalid_api_token: "API tokens",
  app_outdated: "Android builds retired by ANDROID_MIN_VERSION_CODE",
  invalid_provider_token: "Android's Google sign-in",
  webhook_verification_failed: "Clerk/Atria webhooks",
  webhook_handler_failed: "Clerk/Atria webhooks",
  unauthorized: "providers' webhooks",

  // The page that asks decides what to do instead of showing a text.
  phone_required: "lib/ownCustomer.ts and CustomerLogin ask for the phone",
  unauthenticated: "the inboxes send the person to sign in",
  invalid_session: "the inboxes send the person to sign in",
  // Generic: friendlyError reads the codes of its issues, and the fallback text is the right one.
  invalid_request: "its issues carry the codes",
  internal_error: "the fallback says something failed on our side",

  // The status's own text says it (BY_STATUS in lib/errors.ts).
  not_found: "404",
  forbidden: "403",
  staff_only: "403",
  customers_only: "403",
  not_your_message: "403",
  cannot_update_own_message: "403",
  account_not_found: "404",
  message_not_found: "404",
  not_a_member: "404",

  // The web never builds such a request; they guard against hand-made ones.
  attachments_require_conversation: "the web starts the conversation before sending files",
  avatar_key_mismatch: "the web sends the key its presign returned",
  photo_managed_in_clerk: "the web offers no upload for personal accounts",
  individual_account: "the web offers it only to organization accounts",
  invalid_id: "ids come from the API",
  invalid_country: "chosen from a list",
  invalid_disappear_after: "chosen from a list",
  invalid_query: "admin search, built by the page",
  invalid_push_subscription: "built by the browser",
  nothing_to_update: "the forms send what changed",
  unread_conflict: "the menu sends one or the other",
  not_a_poll: "voting is offered on polls only",
  repeated_option_id: "the web numbers the options",
  buttons_have_no_description: "the dialog has no description for buttons",
  text_or_attachments_or_sticker_required: "the composer sends nothing empty",
  goes_alone: "the composer sends a location, contact or poll alone",
  interactive_needs_text_alone: "the dialog sends text alone",
};

const CODE = "([a-z][a-z0-9]*(?:_[a-z0-9]+)+|[a-z]{4,})";
const PATTERNS = [
  new RegExp(`HttpError\\(\\s*\\d+\\s*,\\s*"${CODE}"`, "g"),
  new RegExp(`\\berror:\\s*"${CODE}"`, "g"),
  new RegExp(`\\bmessage:\\s*"${CODE}"`, "g"),
  // zod's checks with their message as the last argument: .refine(fn, "code"), .max(5, "code").
  new RegExp(`\\.(?:refine|regex|max|min|length)\\([^\\n]*?,\\s*"${CODE}"\\s*\\)`, "g"),
  // A code chosen in the throw itself: HttpError(429, a ? "one_code" : "other_code").
  new RegExp(`HttpError\\(\\s*\\d+\\s*,\\s*[^"\\n]*\\?\\s*"${CODE}"\\s*:\\s*"${CODE}"`, "g"),
];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

function apiCodes(): Map<string, string> {
  const found = new Map<string, string>();
  for (const file of sources(API_SRC)) {
    const text = readFileSync(file, "utf8");
    for (const pattern of PATTERNS) {
      for (const match of text.matchAll(pattern)) {
        for (const code of match.slice(1)) if (code && !found.has(code)) found.set(code, relative(API_SRC, file));
      }
    }
  }
  return found;
}

describe("API error codes", () => {
  const codes = apiCodes();

  it("finds the codes the API writes", () => {
    expect(codes.size).toBeGreaterThan(100);
    expect(codes.has("rate_limit_exceeded")).toBe(true);
  });

  it("have a text in lib/errors.ts", () => {
    const missing = [...codes]
      .filter(([code]) => !hasText(code) && !(code in NOT_FOR_THE_WEB))
      .map(([code, file]) => `${code} (${file})`);
    expect(missing).toEqual([]);
  });

  it("are left out only while the API still has them", () => {
    expect(Object.keys(NOT_FOR_THE_WEB).filter((code) => !codes.has(code))).toEqual([]);
  });
});
