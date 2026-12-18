import { MAX_WEBHOOKS_PER_ACCOUNT } from "@messages/shared-types";
import { describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { friendlyError } from "./errors";
import { translator } from "./i18n";
import { en } from "./texts/en";

const es = translator("es", null);
const apiError = (status: number, body: unknown) => new ApiError("/x", status, JSON.stringify(body));

describe("friendlyError", () => {
  it("keeps the old message shape on ApiError", () => {
    const err = apiError(429, { error: "rate_limit_exceeded" });
    expect(err.message).toBe('API /x failed: 429 {"error":"rate_limit_exceeded"}');
    expect(err).toMatchObject({ status: 429, code: "rate_limit_exceeded" });
  });

  it("finds the text of an API code, with its limit", () => {
    expect(friendlyError(es, apiError(409, { error: "too_many_webhooks" }))).toBe(
      `Esta cuenta ya tiene ${MAX_WEBHOOKS_PER_ACCOUNT} webhooks. Elimina alguno para crear otro.`,
    );
  });

  it("reads the code of a refused field", () => {
    const err = apiError(400, { error: "invalid_request", issues: [{ path: ["emoji"], message: "not_an_emoji" }] });
    expect(friendlyError(es, err)).toBe("Elige un solo emoji.");
  });

  it("tells Clerk's sign-up limit apart from the messages one", () => {
    const clerk = { errors: [{ code: "signup_rate_limit_exceeded" }] };
    expect(friendlyError(es, clerk)).toMatch(/cuentas nuevas/);
    expect(friendlyError(es, apiError(429, { error: "rate_limit_exceeded" }))).toMatch(/mensajes por hora/);
    // Also when only the text is left, as the outbox keeps it.
    expect(friendlyError(es, new Error("signup_rate_limit_exceeded"))).toMatch(/cuentas nuevas/);
  });

  it("falls back on the status, then on the given text", () => {
    expect(friendlyError(es, apiError(403, { error: "something_new" }))).toBe("No tienes permiso para hacer esto.");
    expect(friendlyError(es, apiError(500, { error: "internal_error" }), "fallback")).toBe("fallback");
    expect(friendlyError(es, new ApiError("/x", 502, "<html>bad gateway</html>"), "fallback")).toBe("fallback");
  });

  it("matches a message kept as text, as before", () => {
    expect(friendlyError(es, 'API /messages failed: 409 {"error":"too_many_pinned"}')).toMatch(/fijar hasta/);
    expect(friendlyError(es, new TypeError("Failed to fetch"))).toMatch(/conexión/);
  });

  it("translates", () => {
    const english = translator("en", en);
    expect(friendlyError(english, apiError(409, { error: "too_many_webhooks" }))).toBe(
      `This account already has ${MAX_WEBHOOKS_PER_ACCOUNT} webhooks. Delete one to create another.`,
    );
  });
});
