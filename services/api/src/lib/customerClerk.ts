import type { HydratedDocument, Types } from "mongoose";
import { Conversation, Customer, CustomerIdentifier } from "@messages/db";
import type { CustomerDoc } from "@messages/db";
import { env } from "../env.js";
import { clerkUserForPhone, createSignInTicket, getClerkProfile, replaceClerkPhone } from "./clerkUsers.js";
import { HttpError } from "./httpError.js";
import { logger } from "./logger.js";

type Verified = { type: "phone" | "email"; value: string };

const clerkIdOf = (customer: CustomerDoc) => customer.authProviders.find((p) => p.provider === "clerk")?.providerUserId;

/**
 * The customer behind a Clerk user. The first time they need a phone, verified in Clerk or by us (`provenPhone`); they become
 * the customer who already has it (or their email), so what organizations wrote to them is there.
 */
export async function customerOfClerkUser(
  clerkUserId: string,
  provenPhone?: string,
): Promise<HydratedDocument<CustomerDoc>> {
  const { phones: inClerk, emails, fullName } = await getClerkProfile(clerkUserId);
  const phones = [...new Set([...(provenPhone ? [provenPhone] : []), ...inClerk])];
  const verified: Verified[] = [
    ...phones.map((value) => ({ type: "phone" as const, value })),
    ...emails.map((value) => ({ type: "email" as const, value })),
  ];

  let customer = await Customer.findOne({
    authProviders: { $elemMatch: { provider: "clerk", providerUserId: clerkUserId } },
  });
  if (!customer) {
    if (!phones.length) {
      // Whether organizations already wrote to their email, so the page can say it is worth confirming the phone.
      const written = await CustomerIdentifier.find({ type: "email", value: { $in: emails } });
      const waiting = Boolean(
        written.length && (await Conversation.exists({ customerId: { $in: written.map((w) => w.customerId) } })),
      );
      throw new HttpError(409, "phone_required", undefined, { waiting });
    }
    for (const { type, value } of verified) {
      const known = await CustomerIdentifier.findOne({ type, value });
      const owner = known && (await Customer.findById(known.customerId));
      // One that signs in with another Clerk user is someone else, who had this number or email before.
      if (owner && !clerkIdOf(owner)) {
        customer = owner;
        break;
      }
    }
    customer ??= new Customer({ authProviders: [] });
    customer.authProviders.push({ provider: "clerk", providerUserId: clerkUserId, linkedAt: new Date() });
  }
  customer.lastLoginAt = new Date();
  // The teams they write to see it, as in their Clerk profile (never their username or email). Someone
  // who entered with their phone has none there yet: that is no reason to forget the one they had.
  if (fullName) customer.displayName = fullName;
  await customer.save();

  for (const identifier of verified) await claim(customer, identifier);
  return customer;
}

async function clerkUserStillHas(clerkUserId: string, type: Verified["type"], value: string): Promise<boolean> {
  try {
    const { phones, emails } = await getClerkProfile(clerkUserId);
    return (type === "phone" ? phones : emails).includes(value);
  } catch (err) {
    if ((err as { status?: number }).status === 404) return false;
    throw err;
  }
}

/** Makes a verified phone or email lead to this customer from now on. */
export async function claim(customer: HydratedDocument<CustomerDoc>, { type, value }: Verified): Promise<void> {
  const known = await CustomerIdentifier.findOne({ type, value });
  if (!known) {
    await CustomerIdentifier.create({ type, value, customerId: customer._id });
    return;
  }
  if (known.customerId.equals(customer._id)) return;

  const owner = await Customer.findById(known.customerId);
  if (owner?.lastLoginAt) {
    // Someone who signs in with a code keeps it, and so does another Clerk user who still has it (people
    // who enter with their phone get one). One who no longer has it loses it: whoever is here has just
    // proved it, and Clerk gives each email to one user only. Their conversations stay with them.
    const ownerClerkId = clerkIdOf(owner);
    if (!ownerClerkId || (await clerkUserStillHas(ownerClerkId, type, value))) return;
  } else if (owner) {
    // Nobody ever signed in as this one: an organization wrote to the number or email.
    for (const conversation of await Conversation.find({ customerId: owner._id })) {
      const { accountId } = conversation;
      if (await Conversation.exists({ accountId, customerId: customer._id })) continue;
      conversation.customerId = customer._id;
      await conversation.save();
    }
  }
  known.customerId = customer._id;
  await known.save();
}

/**
 * Someone who just proved `phone` gets a Clerk session too, so there is one kind of person whether they
 * work in an organization or not: a ticket the web and the app exchange for it (`signInTicket` in
 * `POST /auth/otp/verify`). The customer is tied to the Clerk user that has the phone, or to a new one.
 * Undefined when that can't be done, and then they go on with the customer session alone, as before:
 * without Clerk, when Clerk refuses, or when that Clerk user is already another customer (who entered
 * once by email and once by phone), whom only a person could merge.
 */
export async function signInTicketFor(
  customer: HydratedDocument<CustomerDoc>,
  phone: string,
): Promise<string | undefined> {
  if (!env.clerkSecretKey) return undefined;
  try {
    let clerkUserId = clerkIdOf(customer);
    if (!clerkUserId) {
      const user = await clerkUserForPhone(phone);
      const other =
        !user.created &&
        (await Customer.exists({
          _id: { $ne: customer._id },
          authProviders: { $elemMatch: { provider: "clerk", providerUserId: user.id } },
        }));
      if (other) return undefined;
      customer.authProviders.push({ provider: "clerk", providerUserId: user.id, linkedAt: new Date() });
      await customer.save();
      clerkUserId = user.id;
    }
    return await createSignInTicket(clerkUserId);
  } catch (err) {
    logger.error({ err }, "Could not give a Clerk session to a phone sign-in");
    return undefined;
  }
}

/** The phone a customer is reached at, if any. */
export async function phoneOfCustomer(customerId: Types.ObjectId | string): Promise<string | null> {
  const known = await CustomerIdentifier.findOne({ customerId, type: "phone" }).sort({ _id: -1 });
  return known?.value ?? null;
}

/**
 * Makes `phone`, just proved, the customer's only one. The old number no longer leads to them: whoever
 * gets it later won't see their conversations, which stay with them. What organizations wrote to the new
 * number before anyone signed in with it comes along; a number someone else signs in with is refused
 * (`409 phone_in_use`).
 */
export async function changeCustomerPhone(customer: HydratedDocument<CustomerDoc>, phone: string): Promise<void> {
  const known = await CustomerIdentifier.findOne({ type: "phone", value: phone });
  if (known && !known.customerId.equals(customer._id)) {
    const owner = await Customer.findById(known.customerId);
    if (owner?.lastLoginAt) throw new HttpError(409, "phone_in_use");
  }
  // Clerk first: if it refuses, nothing here has changed.
  const clerkUserId = clerkIdOf(customer);
  if (clerkUserId) await replaceClerkPhone(clerkUserId, phone);
  await claim(customer, { type: "phone", value: phone });
  await CustomerIdentifier.deleteMany({ customerId: customer._id, type: "phone", value: { $ne: phone } });
}
