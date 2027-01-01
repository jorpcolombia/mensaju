/**
 * Takes accounts out of the public directory, by their id: the whole organization of each, or the
 * account itself when it is a personal one. The same as unticking it in their profile, where they
 * can show themselves again. Nobody is in it without having chosen so. Safe to run more than once.
 *
 *   doppler run -- pnpm --filter @messages/api exec tsx src/scripts/hideFromDirectory.ts <accountId>…
 */
import { Account, connectDb, Organization } from "@messages/db";
import mongoose from "mongoose";
import { env } from "../env.js";

const ids = process.argv.slice(2);
if (!ids.length || !ids.every((id) => mongoose.isValidObjectId(id))) {
  console.error("Give the ids of the accounts to hide.");
  process.exit(1);
}
await connectDb(env.mongoUri, env.mongoDbName);
for (const id of ids) {
  const account = await Account.findById(id);
  if (!account) {
    console.error(`${id}: there is no such account in ${env.mongoDbName}.`);
    process.exitCode = 1;
    continue;
  }
  const change = { $unset: { showInDirectory: 1 } };
  if (account.ownerType === "individual") {
    await Account.updateOne({ _id: account._id }, change);
    console.log(`${account.name}: personal account hidden in ${env.mongoDbName}.`);
  } else {
    const organization = await Organization.findByIdAndUpdate(account.organizationId, change);
    console.log(`${account.name}: organization "${organization?.name}" hidden in ${env.mongoDbName}.`);
  }
}
await mongoose.disconnect();
