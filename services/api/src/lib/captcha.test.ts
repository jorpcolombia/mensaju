import type { Request } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ turnstileSiteKey: "site" as string | undefined, turnstileSecretKey: "secret" as string | undefined }));
vi.mock("../env.js", () => ({ env }));

import { assertHuman, captchaSiteKey } from "./captcha.js";
import { logger } from "./logger.js";

const req = { ip: "203.0.113.7", headers: {} } as unknown as Request;

function answer(body: unknown, ok = true) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok, json: async () => body } as Response);
}

afterEach(() => {
  vi.restoreAllMocks();
  env.turnstileSiteKey = "site";
  env.turnstileSecretKey = "secret";
});

describe("assertHuman", () => {
  it("lets anyone through when the server has no Turnstile keys", async () => {
    env.turnstileSecretKey = undefined;
    const fetch = answer({ success: false });
    await expect(assertHuman(req, undefined)).resolves.toBeUndefined();
    expect(captchaSiteKey()).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("asks for a token when the check is on", async () => {
    expect(captchaSiteKey()).toBe("site");
    await expect(assertHuman(req, undefined)).rejects.toMatchObject({ status: 403, code: "captcha_required" });
  });

  it("asks Cloudflare about the token, with the person's address", async () => {
    const fetch = answer({ success: true });
    await assertHuman(req, "tok");
    const sent = JSON.parse(String(fetch.mock.calls[0]![1]!.body));
    expect(sent).toEqual({ secret: "secret", response: "tok", remoteip: "203.0.113.7" });
  });

  it("refuses a token Cloudflare does not accept, and logs why", async () => {
    answer({ success: false, "error-codes": ["timeout-or-duplicate"], hostname: "localhost" });
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    await expect(assertHuman(req, "tok")).rejects.toMatchObject({ status: 403, code: "captcha_failed" });
    expect(warn).toHaveBeenCalledWith(
      { errorCodes: ["timeout-or-duplicate"], hostname: "localhost" },
      expect.any(String),
    );
  });

  it("doesn't give Cloudflare the server's own address as the visitor's", async () => {
    for (const ip of ["::1", "127.0.0.1", "::ffff:127.0.0.1", "192.168.1.20", "10.0.0.4", "fd12:459a::1"]) {
      const fetch = answer({ success: true });
      await assertHuman({ ip, headers: {} } as unknown as Request, "tok");
      expect(JSON.parse(String(fetch.mock.calls[0]![1]!.body)).remoteip, ip).toBeUndefined();
      vi.restoreAllMocks();
    }
    const fetch = answer({ success: true });
    await assertHuman({ ip: "::ffff:203.0.113.9", headers: {} } as unknown as Request, "tok");
    expect(JSON.parse(String(fetch.mock.calls[0]![1]!.body)).remoteip).toBe("203.0.113.9");
  });

  it("says so when Cloudflare cannot be reached", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("down"));
    vi.spyOn(logger, "error").mockImplementation(() => {});
    await expect(assertHuman(req, "tok")).rejects.toMatchObject({ status: 502, code: "captcha_unavailable" });
  });
});
