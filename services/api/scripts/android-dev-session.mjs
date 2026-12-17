// Signs the Android app on the emulator in without codes (debug builds only accept it), for
// trying it against the local server. See apps/android/CLAUDE.md.
//
//   doppler run -- node services/api/scripts/android-dev-session.mjs customer   # a test customer
//   doppler run -- node services/api/scripts/android-dev-session.mjs staff      # E2E_CLERK_USER_EMAIL
//
// Both sides meet: the staff user gets an approved organization "E2E-Android" with one account,
// and that account a conversation with the test customer. Everything it makes is named "E2E-…",
// so the e2e cleanup (packages/e2e/cleanup.ts) removes it. It only runs against the development
// database and a Clerk development instance. Pass --print to only print the adb command.
import { execFileSync } from "node:child_process";
import jwt from "jsonwebtoken";
import { createClerkClient } from "@clerk/backend";
import {
  Account,
  connectDb,
  Conversation,
  Customer,
  CustomerIdentifier,
  disconnectDb,
  Organization,
  OrganizationMember,
  User,
} from "@messages/db";

const mode = process.argv[2];
const printOnly = process.argv.includes("--print");
const app = process.env.ANDROID_APP_ID ?? "com.mensaju.app.dev";
const adb = process.env.ADB ?? "adb";
const NAME = "E2E-Android";

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (mode !== "customer" && mode !== "staff") fail("Usage: android-dev-session.mjs customer|staff [--print]");
if (process.env.MONGODB_DB_NAME !== "mensaju_dev") fail("Only for the development database (MONGODB_DB_NAME=mensaju_dev).");
if (!process.env.CLERK_SECRET_KEY?.startsWith("sk_test_")) fail("Only with a Clerk development key.");
const email = process.env.E2E_CLERK_USER_EMAIL ?? fail("Set E2E_CLERK_USER_EMAIL.");

const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
const { data } = await clerk.users.getUserList({ emailAddress: [email] });
const clerkUser = data[0] ?? fail(`No Clerk user with ${email}.`);

await connectDb(process.env.MONGODB_URI, process.env.MONGODB_DB_NAME);

// The test customer, found by the identifier the e2e cleanup looks for.
let identifier = await CustomerIdentifier.findOne({ type: "govId", value: NAME });
if (!identifier) {
  const customer = await Customer.create({ displayName: NAME, lastLoginAt: new Date() });
  identifier = await CustomerIdentifier.create({ type: "govId", value: NAME, customerId: customer._id });
}
const customerId = identifier.customerId;

// The staff user's organization and account (the user exists once they used the web or the app).
const user = await User.findOne({ clerkUserId: clerkUser.id });
if (user) {
  let organization = await Organization.findOne({ name: NAME });
  if (!organization) organization = await Organization.create({ name: NAME, approvalStatus: "approved" });
  await OrganizationMember.updateOne(
    { organizationId: organization._id, userId: user._id },
    { $setOnInsert: { role: "admin" } },
    { upsert: true },
  );
  let account = await Account.findOne({ organizationId: organization._id });
  if (!account) {
    account = await Account.create({
      ownerType: "organization",
      organizationId: organization._id,
      name: NAME,
      approvalStatus: "approved",
    });
  }
  await Conversation.updateOne(
    { accountId: account._id, customerId },
    { $setOnInsert: { lastMessageAt: new Date() } },
    { upsert: true },
  );
  console.log(`Account ${account._id}, customer ${customerId}`);
} else {
  console.log(`Sign in once as ${email} (web or app) and run this again to get the test account.`);
}
await disconnectDb();

let extra;
if (mode === "customer") {
  const token = jwt.sign({ sub: String(customerId), typ: "customer" }, process.env.CUSTOMER_JWT_SECRET, { expiresIn: "30d" });
  extra = ["devCustomerToken", token];
} else {
  const { token } = await clerk.signInTokens.createSignInToken({ userId: clerkUser.id, expiresInSeconds: 600 });
  extra = ["devClerkTicket", token];
}

const args = ["shell", "am", "start", "-n", `${app}/com.mensaju.app.MainActivity`, "--es", ...extra];
if (printOnly) console.log([adb, ...args].join(" "));
else execFileSync(adb, args, { stdio: "inherit" });
