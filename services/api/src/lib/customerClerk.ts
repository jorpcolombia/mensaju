import type { HydratedDocument } from "mongoose";
import { Conversation, Customer, CustomerIdentifier } from "@messages/db";
import type { CustomerDoc } from "@messages/db";
import { getClerkProfile } from "./clerkUsers.js";
import { HttpError } from "./httpError.js";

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
  // The teams they write to see it, as in their Clerk profile (never their username or email).
  customer.displayName = fullName;
  await customer.save();

  for (const identifier of verified) await claim(customer, identifier);
  return customer;
}

/** Makes a verified phone or email lead to this customer from now on. */
async function claim(customer: HydratedDocument<CustomerDoc>, { type, value }: Verified): Promise<void> {
  const known = await CustomerIdentifier.findOne({ type, value });
  if (!known) {
    await CustomerIdentifier.create({ type, value, customerId: customer._id });
    return;
  }
  if (known.customerId.equals(customer._id)) return;

  const owner = await Customer.findById(known.customerId);
  if (owner?.lastLoginAt) {
    // Someone who signs in with a code keeps it. Another Clerk user no longer has it: whoever is here
    // has just proved it, and Clerk gives each email to one user only. Their conversations stay with them.
    if (!clerkIdOf(owner)) return;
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
