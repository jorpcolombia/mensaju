import { LANGUAGES } from "@messages/shared-types";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../env.js", () => ({ env: { webBaseUrl: "https://mensaju.test", resendApiKey: "k", emailFrom: "a@b.c" } }));

import {
  customerOutreachSms,
  sendCustomerOutreachEmail,
  sendOrgInviteEmail,
  sendSalesContactEmail,
  sendVerificationDecisionEmail,
  sendVerificationRequestEmail,
} from "./email.js";

afterEach(() => void vi.unstubAllGlobals());

it("writes every email in the three languages, with what each one needs", async () => {
  const sent: { to: string[]; subject: string; text: string; html: string }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body));
    return new Response("{}");
  });
  const link = "https://mensaju.test/x";
  for (const language of [...LANGUAGES, undefined]) {
    const who = { to: "a@example.com", language };
    await sendOrgInviteEmail({ ...who, organizationName: "Acme", inviteId: "1" });
    await sendVerificationRequestEmail({ ...who, kind: "organization", name: "Acme", note: "Our note", link });
    for (const action of ["approve", "reject", "suspend", "reinstate"] as const) {
      await sendVerificationDecisionEmail({ ...who, name: "Acme", action, note: "Our note", link });
    }
    await sendCustomerOutreachEmail({ ...who, senderName: "Acme" });
    await sendSalesContactEmail({
      ...who,
      plan: "premium",
      company: "Acme",
      contactName: "Ana",
      email: "ana@example.com",
      socialImpact: { kind: "ngo", description: "Comedores", registration: "900" },
    });
  }
  const each = sent.length / 4;
  for (const { subject, text, html, to } of sent) {
    expect(to).toEqual(["a@example.com"]);
    expect(subject).toContain("Acme");
    expect(text).not.toMatch(/undefined|\[object/);
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).not.toMatch(/undefined|\[object/);
  }
  expect(sent.filter(({ text }) => text.includes("Our note"))).toHaveLength(4 * 5);
  expect(sent.filter(({ text }) => text.includes("https://mensaju.test/"))).toHaveLength(4 * (each - 1));
  // Nothing is left in another language by mistake, and Spanish is the one without a choice.
  const texts = (language: number) => sent.slice(language * each, (language + 1) * each).map((e) => e.subject + e.text);
  expect(new Set([0, 1, 2].flatMap(texts)).size).toBe(3 * each);
  expect(texts(3)).toEqual(texts(0));
  expect(customerOutreachSms("Acme", "pt")).toMatch(/^Acme enviou .*https:\/\/mensaju\.test\/c$/);
});

it("lays out what people wrote as text, never as HTML", async () => {
  const sent: { text: string; html: string }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body));
    return new Response("{}");
  });
  await sendVerificationRequestEmail({
    to: "a@example.com",
    kind: "account",
    name: '<img src=x onerror="alert(1)">',
    note: "<script>x</script>\nsecond line",
    link: "javascript:alert(1)",
  });
  const [{ text, html }] = sent;
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("<img src=x");
  expect(html).toContain("&lt;script&gt;x&lt;/script&gt;<br>second line");
  expect(html).not.toContain('href="javascript:');
  expect(text).toContain("<script>x</script>\nsecond line");
});
