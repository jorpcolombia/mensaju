/**
 * Gives the organization accounts from before the link rule the link they should have:
 * /m/<organization>/<channel> under a verified organization, a random one under any other.
 * The names they had keep opening them. Safe to run more than once.
 *
 *   doppler run -- pnpm --filter @messages/api exec tsx src/scripts/relinkAccounts.ts
 */
import { Account, connectDb, Organization } from "@messages/db";
import mongoose from "mongoose";
import { env } from "../env.js";
import { ensureOrganizationAccountLink, relinkOrganizationAccounts } from "../lib/accountLinks.js";

await connectDb(env.mongoUri, env.mongoDbName);
let organizations = 0;
for await (const organization of Organization.find()) {
  if (organization.approvalStatus === "approved") {
    await relinkOrganizationAccounts(organization);
  } else {
    for (const account of await Account.find({ ownerType: "organization", organizationId: organization._id })) {
      await ensureOrganizationAccountLink(account, organization);
    }
  }
  organizations++;
}
console.log(`Relinked the accounts of ${organizations} organizations in ${env.mongoDbName}.`);
await mongoose.disconnect();
