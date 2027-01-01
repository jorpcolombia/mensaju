import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { clerkFrontendApi, contentSecurityPolicy, scriptHash } from "./contentSecurityPolicy";
import { THEME_SCRIPT } from "./theme";

describe("contentSecurityPolicy", () => {
  it("reads Clerk's Frontend API from the publishable key", () => {
    const key = `pk_live_${Buffer.from("clerk.mensaju.com$").toString("base64")}`;
    expect(clerkFrontendApi(key)).toBe("clerk.mensaju.com");
    expect(clerkFrontendApi(undefined)).toBeNull();
    expect(clerkFrontendApi("pk_test_%%%")).toBeNull();
  });

  it("hashes the theme script as the browser does", async () => {
    const expected = createHash("sha256").update(THEME_SCRIPT).digest("base64");
    expect(await scriptHash(THEME_SCRIPT)).toBe(`'sha256-${expected}'`);
  });

  it("allows the nonce, the hash and Clerk's host, and no framing", () => {
    const policy = contentSecurityPolicy({
      nonce: "abc",
      themeScriptHash: "'sha256-x'",
      clerkHost: "clerk.mensaju.com",
      dev: false,
    });
    expect(policy).toMatch(/script-src [^;]*'nonce-abc' 'sha256-x' 'strict-dynamic'/);
    expect(policy).toMatch(/connect-src [^;]*https:\/\/clerk\.mensaju\.com/);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain("unsafe-eval");
  });
});
