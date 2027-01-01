import { readFile, readdir } from "node:fs/promises";
import {
  DELETE_WINDOW_MS,
  DOCUMENT_TYPES,
  EDIT_WINDOW_MS,
  MAX_ATTACHMENT_BYTES,
} from "@messages/shared-types";
import { describe, expect, it } from "vitest";

// The Android and iOS apps (apps/android, apps/ios) keep hand-made copies of a few things the server
// decides. These checks run with the API's tests, so a change on one side fails here until the others follow.

const android = new URL("../../../apps/android/app/src/main/", import.meta.url);
const read = (path: string) => readFile(new URL(path, android), "utf8");

/** The value of a Kotlin constant written as a product of numbers (`100L * 1024 * 1024`). */
function kotlinConstant(source: string, name: string): number | undefined {
  const expression = new RegExp(`const val ${name} = ([0-9L_* ]+)`).exec(source)?.[1];
  if (!expression) return undefined;
  return expression
    .split("*")
    .reduce((total, factor) => total * Number(factor.trim().replace(/[L_]/g, "")), 1);
}

/**
 * Error codes the apps can get from the routes they call: `errorText` (Common.kt, Common.swift) must turn each into a
 * sentence, as `apps/web/lib/errors.ts` does, instead of "Algo salió mal (code)".
 */
const APP_ERROR_CODES = [
  // Sign-in and phone (auth/otp, auth/whatsapp, the QR, Clerk).
  "invalid_code",
  "form_code_incorrect",
  "login_expired",
  "verification_expired",
  "login_taken",
  "phone_in_use",
  "too_many_attempts",
  "too_many_requests",
  "captcha_required",
  "captcha_failed",
  "captcha_unavailable",
  "missing_country_code",
  "unsupported_country_code",
  "form_identifier_exists",
  "signup_rate_limit_exceeded",
  "reverification_cancelled",
  // Sending and limits.
  "rate_limit_exceeded",
  "daily_messages_exceeded",
  "monthly_contacts_exceeded",
  "account_blocked_by_you",
  "blocked_by_customer",
  "request_pending",
  "customer_requests_exceeded",
  "account_blocked",
  "sticker_not_available",
  "reply_not_found",
  "payload_too_large",
  "invalid_json",
  // Files.
  "attachment_too_large",
  "attachment_type_mismatch",
  "attachment_not_uploaded",
  // What one does with a message or a conversation.
  "too_late",
  "too_many_pinned",
  "already_viewed",
  "not_for_you",
  "only_one_option",
  "option_not_found",
  "too_many_searches",
  "app_outdated",
  "forbidden",
  "not_found",
];

describe("android app", () => {
  it("offers the same document types as limits.ts", async () => {
    const source = await read("java/com/mensaju/app/media/DocumentTypes.kt");
    const block = /DOCUMENT_TYPES = mapOf\(([\s\S]*?)\n\)/.exec(source)?.[1];
    expect(block, "DOCUMENT_TYPES not found in DocumentTypes.kt").toBeDefined();
    const kotlin = Object.fromEntries(
      [...block!.matchAll(/"([^"]+)" to "([^"]+)"/g)].map((m) => [m[1], m[2]]),
    );
    expect(kotlin).toEqual(DOCUMENT_TYPES);
  });

  it("turns into text every error code it can get", async () => {
    const source = await read("java/com/mensaju/app/ui/Common.kt");
    const body = /fun errorText\([\s\S]*?\n\}/.exec(source)?.[0];
    expect(body, "errorText not found in ui/Common.kt").toBeDefined();
    const mapped = new Set([...body!.matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1]));
    expect(APP_ERROR_CODES.filter((code) => !mapped.has(code))).toEqual([]);
  });

  it("applies the size limits and the edit and delete windows of limits.ts", async () => {
    const uploader = await read("java/com/mensaju/app/media/MediaUploader.kt");
    expect(kotlinConstant(uploader, "MAX_IMAGE_BYTES")).toBe(MAX_ATTACHMENT_BYTES.image);
    expect(kotlinConstant(uploader, "MAX_VIDEO_BYTES")).toBe(MAX_ATTACHMENT_BYTES.video);
    expect(kotlinConstant(uploader, "MAX_AUDIO_BYTES")).toBe(MAX_ATTACHMENT_BYTES.audio);
    expect(kotlinConstant(uploader, "MAX_DOCUMENT_BYTES")).toBe(MAX_ATTACHMENT_BYTES.document);
    const thread = await read("java/com/mensaju/app/thread/ThreadScreen.kt");
    expect(kotlinConstant(thread, "EDIT_WINDOW_MS")).toBe(EDIT_WINDOW_MS);
    expect(kotlinConstant(thread, "DELETE_WINDOW_MS")).toBe(DELETE_WINDOW_MS);
  });

  it("has every string in Spanish, English and Portuguese", async () => {
    const names = async (folder: string) => {
      const files = (await readdir(new URL(`res/${folder}/`, android))).filter((file) =>
        file.endsWith(".xml"),
      );
      const xml = (await Promise.all(files.map((file) => read(`res/${folder}/${file}`)))).join(
        "\n",
      );
      return [...xml.matchAll(/<(?:string|plurals|string-array) name="([^"]+)"/g)]
        .map((m) => m[1])
        .sort();
    };
    const spanish = await names("values");
    expect(await names("values-en")).toEqual(spanish);
    expect(await names("values-pt")).toEqual(spanish);
  });
});

describe("ios app", () => {
  const ios = new URL("../../../apps/ios/Mensaju/", import.meta.url);
  const readIos = (path: string) => readFile(new URL(path, ios), "utf8");
  const constant = (source: string, name: string) => {
    const expression = new RegExp(`let ${name} = ([0-9_* ]+)`).exec(source)?.[1];
    return expression?.split("*").reduce((total, n) => total * Number(n.replace(/[_ ]/g, "")), 1);
  };
  const strings = async (language: string) => {
    const source = await readIos(`Resources/${language}.lproj/Localizable.strings`);
    return new Map([...source.matchAll(/^"([^"]+)" = "(.*)";$/gm)].map((m) => [m[1]!, m[2]!]));
  };

  it("offers the same document types as limits.ts", async () => {
    const source = await readIos("Media/DocumentTypes.swift");
    const block = /let documentTypes[^\n]*\[\r?\n([\s\S]*?)\r?\n\]/.exec(source)?.[1];
    expect(block, "documentTypes not found in DocumentTypes.swift").toBeDefined();
    expect(
      Object.fromEntries([...block!.matchAll(/"([^"]+)": "([^"]+)"/g)].map((m) => [m[1], m[2]])),
    ).toEqual(DOCUMENT_TYPES);
  });

  it("turns into text every error code it can get", async () => {
    const source = await readIos("UI/Common.swift");
    const body = /func errorText\([\s\S]*?\n\}/.exec(source)?.[0];
    expect(body, "errorText not found in UI/Common.swift").toBeDefined();
    const cases = [...body!.matchAll(/case ([^:]+):/g)].flatMap((m) =>
      [...m[1]!.matchAll(/"([a-z0-9_]+)"/g)].map((code) => code[1]),
    );
    expect(APP_ERROR_CODES.filter((code) => !cases.includes(code))).toEqual([]);
  });

  it("applies the size limits and the edit and delete windows of limits.ts", async () => {
    const uploader = await readIos("Media/MediaUploader.swift");
    expect(constant(uploader, "maxImageBytes")).toBe(MAX_ATTACHMENT_BYTES.image);
    expect(constant(uploader, "maxVideoBytes")).toBe(MAX_ATTACHMENT_BYTES.video);
    expect(constant(uploader, "maxAudioBytes")).toBe(MAX_ATTACHMENT_BYTES.audio);
    expect(constant(uploader, "maxDocumentBytes")).toBe(MAX_ATTACHMENT_BYTES.document);
    const list = await readIos("Thread/MessageList.swift");
    expect(constant(list, "editWindowMs")).toBe(EDIT_WINDOW_MS);
    expect(constant(list, "deleteWindowMs")).toBe(DELETE_WINDOW_MS);
  });

  it("has every string it uses in Spanish, English and Portuguese, with the same arguments", async () => {
    const spanish = await strings("es");
    for (const language of ["en", "pt"]) {
      const other = await strings(language);
      expect([...other.keys()].sort()).toEqual([...spanish.keys()].sort());
      const holes = (text: string) => text.match(/%(\d\$)?@/g)?.length ?? 0;
      expect([...spanish].filter(([key, text]) => holes(text) !== holes(other.get(key)!))).toEqual([]);
    }
    const files = (await readdir(ios, { recursive: true })).filter((file) => file.endsWith(".swift"));
    const code = (await Promise.all(files.map((file) => readIos(file.replaceAll("\\", "/"))))).join("\n");
    const used = [...code.matchAll(/\bL\("([a-z_]+)"/g)].map((m) => m[1]!);
    expect(used.length).toBeGreaterThan(50);
    expect(used.filter((key) => !spanish.has(key))).toEqual([]);
  });
});
