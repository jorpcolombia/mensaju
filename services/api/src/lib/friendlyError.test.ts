import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// The web's own copy: what a person reads when the API or Clerk says no.
import { friendlyError } from "../../../../apps/web/lib/errors.ts";

const t = Object.assign((text: string, ...values: unknown[]) => text.replace(/\{(\d+)\}/g, (_, i: string) => String(values[Number(i)])), { rich: () => null, language: "es", locale: "es-CO" }) as never;
const HOURLY = "Llegaste al límite de 20 mensajes por hora. Verifica la organización para quitarlo.";

/** What Clerk's browser SDK throws (ClerkAPIResponseError): the code apart from the message. */
function clerkError(code: string, message: string) {
  return Object.assign(new Error(message), { errors: [{ code, message }] });
}

/** What `apiFetch` throws for a response that isn't ok. */
function apiError(path: string, status: number, body: string) {
  return new Error(`API ${path} failed: ${status} ${body}`);
}

describe("friendlyError", () => {
  it("doesn't take Clerk's limit on new sign-ups for the 20 messages an hour", () => {
    const text = friendlyError(t, clerkError("signup_rate_limit_exceeded", "Too many sign-ups, try later"));
    expect(text).not.toBe(HOURLY);
    expect(text).toBe("Se crearon demasiadas cuentas nuevas en poco tiempo. Espera unos minutos e inténtalo de nuevo.");
  });

  it("still names the hourly limit when sending is what hit it", () => {
    const err = apiError("/conversations/abc/messages", 429, '{"error":"rate_limit_exceeded"}');
    expect(friendlyError(t, err)).toBe(HOURLY);
  });

  it("gives the sign-in limiters' 429, which has no code, the generic message", () => {
    const err = apiError("/auth/otp/request", 429, "Too many requests, please try again later.");
    expect(friendlyError(t, err)).toBe("Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo.");
  });

  it("tells a code from a longer one that contains it", () => {
    expect(friendlyError(t, apiError("/x", 403, '{"error":"account_blocked_by_you"}'))).toBe(
      "Bloqueaste esta cuenta. Desbloquéala para escribirle.",
    );
    expect(friendlyError(t, apiError("/x", 403, '{"error":"account_blocked"}'))).toBe(
      "Esta cuenta no puede enviar mensajes porque está suspendida o no fue aprobada.",
    );
  });

  it("tells a token Cloudflare refused from a check that didn't answer", () => {
    const failed = friendlyError(t, apiError("/auth/otp/request", 403, '{"error":"captcha_failed"}'));
    const unavailable = friendlyError(t, apiError("/auth/otp/request", 502, '{"error":"captcha_unavailable"}'));
    expect(failed).toBe("No pudimos confirmar que no eres un robot. Inténtalo de nuevo.");
    expect(unavailable).not.toBe(failed);
  });

  it("gives every 429 the API sends its own message, not the hourly one", () => {
    const src = new URL("../", import.meta.url);
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
      (f) => f.endsWith(".ts") && !f.endsWith(".test.ts"),
    );
    const codes = new Set(
      files.flatMap((f) =>
        [...readFileSync(new URL(f.replaceAll("\\", "/"), src), "utf8").matchAll(/HttpError\(\s*429,\s*"(\w+)"/g)].map(
          (m) => m[1],
        ),
      ),
    );
    // The plan's two, chosen by a ternary in lib/plans.ts.
    codes.add("daily_messages_exceeded").add("monthly_contacts_exceeded");
    // Only MCP clients get this one, and they read the code.
    codes.delete("too_many_searches");
    expect(codes).toContain("rate_limit_exceeded");
    for (const code of codes) {
      const text = friendlyError(t, apiError("/x", 429, `{"error":"${code}"}`), "fallback");
      expect(text, code).not.toBe("fallback");
      if (code !== "rate_limit_exceeded") expect(text, code).not.toBe(HOURLY);
    }
  });
});
