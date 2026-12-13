function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. Run the suite with \`pnpm test:e2e\` (Doppler config "dev").`);
  return value;
}

/** Everything the suite needs, checked up front so it can never touch production. */
export const env = {
  baseUrl: required("WEB_BASE_URL"),
  clerkSecretKey: required("CLERK_SECRET_KEY"),
  clerkPublishableKey: required("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"),
  userEmail: required("E2E_CLERK_USER_EMAIL"),
  customerJwtSecret: required("CUSTOMER_JWT_SECRET"),
  mongoUri: required("MONGODB_URI"),
  mongoDbName: required("MONGODB_DB_NAME"),
};

if (new URL(env.baseUrl).hostname !== "localhost") {
  throw new Error(`E2E tests only run against localhost, not ${env.baseUrl}`);
}
if (!env.clerkSecretKey.startsWith("sk_test_") || !env.clerkPublishableKey.startsWith("pk_test_")) {
  throw new Error("E2E tests need Clerk development keys (sk_test_ / pk_test_)");
}
if (env.mongoDbName !== "mensaju_dev") {
  throw new Error(`E2E tests only run against the mensaju_dev database, not ${env.mongoDbName}`);
}
