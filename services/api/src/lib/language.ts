import type { Request } from "express";
import { Customer, Organization, type AccountDoc } from "@messages/db";
import { isLanguage, LANGUAGE_COOKIE, type Language } from "@messages/shared-types";

const COOKIE = new RegExp(`(?:^|;\\s*)${LANGUAGE_COOKIE}=([a-z]{2})(?:;|$)`);

/** The language the web app is being shown in to whoever makes the request. Other clients don't say. */
export function requestLanguage(req: Request): Language | undefined {
  const value = COOKIE.exec(req.headers.cookie ?? "")?.[1];
  return isLanguage(value) ? value : undefined;
}

/**
 * Keeps the language the person last used the app in, for the emails and notifications they get
 * while they are not there.
 */
export async function rememberLanguage(
  person: { language?: Language; save(): Promise<unknown> },
  req: Request,
): Promise<void> {
  const language = requestLanguage(req);
  if (!language || language === person.language) return;
  person.language = language;
  await person.save();
}

/** The same for a customer, who is not loaded on each request: done when they open their inbox. */
export async function rememberCustomerLanguage(customerId: string, req: Request): Promise<void> {
  const language = requestLanguage(req);
  if (language) await Customer.updateOne({ _id: customerId, language: { $ne: language } }, { language });
}

/** What an account speaks: its own language, or else that of its organization. */
export async function accountLanguage(
  account: Pick<AccountDoc, "language" | "organizationId">,
): Promise<Language | undefined> {
  if (account.language || !account.organizationId) return account.language;
  return (await Organization.findById(account.organizationId).select("language"))?.language;
}
