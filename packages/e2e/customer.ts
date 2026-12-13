import type { Browser, Page } from "@playwright/test";
import { createHmac } from "node:crypto";
import { env } from "./env.js";

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Same token the API issues after a phone code (services/api/src/lib/customerSession.ts). */
function customerToken(customerId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const body = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: customerId, typ: "customer", iat: now, exp: now + 3600 })}`;
  return `${body}.${createHmac("sha256", env.customerJwtSecret).update(body).digest("base64url")}`;
}

/** A separate browser session already signed in as the customer (no SMS involved). */
export async function openAsCustomer(browser: Browser, customerId: string): Promise<Page> {
  const context = await browser.newContext({ baseURL: env.baseUrl, locale: "es-CO" });
  await context.addInitScript(
    (session) => window.localStorage.setItem("messages.customerSession", session),
    JSON.stringify({ token: customerToken(customerId), customerId }),
  );
  return context.newPage();
}
