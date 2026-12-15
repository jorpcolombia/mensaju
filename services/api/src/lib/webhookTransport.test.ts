import { describe, expect, it } from "vitest";
import { isPrivateAddress, webhookUrlProblem } from "./webhookTransport.js";

describe("webhook addresses", () => {
  it("refuses our own network in every spelling", () => {
    for (const ip of ["127.0.0.1", "10.0.0.5", "172.16.3.4", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "::ffff:127.0.0.1"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700::1111"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });

  it("wants https, no credentials and no local names", () => {
    expect(webhookUrlProblem("https://example.com/hook")).toBeNull();
    expect(webhookUrlProblem("http://example.com/hook")).toBe("https_required");
    expect(webhookUrlProblem("http://example.com/hook", { allowHttp: true })).toBeNull();
    expect(webhookUrlProblem("https://api.localhost/x")).toBe("private_address");
    expect(webhookUrlProblem("https://[::ffff:7f00:1]/x")).toBe("private_address");
    expect(webhookUrlProblem("not a url")).toBe("invalid_url");
  });
});
