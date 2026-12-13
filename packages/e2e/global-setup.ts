import { clerkSetup } from "@clerk/testing/playwright";
import { env } from "./env.js";

/** Gets a Clerk testing token, which lets the suite sign in without bot checks. */
export default async function globalSetup() {
  await clerkSetup({ publishableKey: env.clerkPublishableKey, secretKey: env.clerkSecretKey, dotenv: false });
}
