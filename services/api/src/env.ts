function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  mongoUri: process.env.MONGODB_URI ?? "mongodb://localhost:27017/messages",
  // Database within the cluster (dev and production share one); unset = the URI's own.
  mongoDbName: process.env.MONGODB_DB_NAME?.trim() || undefined,
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",

  // Extra browser origins allowed to call the API cross-origin. The bundled web app is
  // same-origin (/api), so this is only needed for other clients; empty by default.
  corsOrigins: (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),

  // A single Clerk application serves agents and admins. Admin access is granted by
  // user id in `config/admins.ts`, not by a separate Clerk app.
  clerkSecretKey: process.env.CLERK_SECRET_KEY,
  clerkWebhookSigningSecret: process.env.CLERK_WEBHOOK_SIGNING_SECRET,

  // Extra addresses told about new verification requests. The platform admins listed in
  // config/admins.ts are always notified too, at their verified Clerk email.
  adminNotifyEmails: (process.env.ADMIN_NOTIFY_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),

  ablyApiKey: process.env.ABLY_API_KEY,

  // KLIPY (GIFs and stickers). The apps search it themselves with this key; unset = no GIFs.
  klipyApiKey: process.env.KLIP_API_KEY,

  // Voice notes written out by Cloudflare Workers AI (lib/transcription.ts); without both = off.
  cloudflareAccountId: process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || undefined,
  cloudflareAiToken: process.env.CLOUDFLARE_AI_TOKEN?.trim() || undefined,

  s3Bucket: process.env.S3_BUCKET,
  s3Region: process.env.S3_REGION,
  // Optional S3-compatible endpoint (Cloudflare R2); unset = AWS S3.
  s3Endpoint: process.env.S3_ENDPOINT,

  customerJwtSecret: process.env.CUSTOMER_JWT_SECRET,

  // SMS through Onurix: the account's id and key, and the name of its app for sign-in codes.
  onurixClientId: process.env.ONURIX_CLIENT_ID,
  onurixKey: process.env.ONURIX_KEY,
  onurixAppName: process.env.ONURIX_APP_NAME,

  // Robot check (Cloudflare Turnstile) before sending a sign-in code by SMS or WhatsApp. Off unless both are set,
  // and always off outside production (NODE_ENV=production, set by the Dockerfile): developing, nobody is asked.
  turnstileSiteKey: process.env.TURNSTILE_SITE_KEY,
  turnstileSecretKey: process.env.NODE_ENV === "production" ? process.env.TURNSTILE_SECRET_KEY : undefined,

  // Push. FCM: the service-account JSON (single line). APNs: .p8 key contents (escaped newlines ok).
  fcmServiceAccountJson: process.env.FCM_SERVICE_ACCOUNT_JSON,
  apnsKeyP8: process.env.APNS_KEY_P8,
  apnsKeyId: process.env.APNS_KEY_ID,
  apnsTeamId: process.env.APNS_TEAM_ID,
  apnsBundleId: process.env.APNS_BUNDLE_ID,
  apnsProduction: process.env.APNS_PRODUCTION === "true",

  resendApiKey: process.env.RESEND_API_KEY,
  emailFrom: process.env.EMAIL_FROM,
  webBaseUrl: process.env.WEB_BASE_URL ?? "http://localhost:3000",

  atriaClientId: process.env.ATRIA_CLIENT_ID,
  atriaClientSecret: process.env.ATRIA_CLIENT_SECRET,
  /** What Atria sends to prove that a message the line received comes from it. */
  atriaWebhookSecret: process.env.ATRIA_WEBHOOK_SECRET,
  /** Mensaju's WhatsApp line, the one people write to sign in (digits only, with country code). */
  atriaWhatsappNumber: process.env.ATRIA_WHATSAPP_NUMBER?.replace(/\D/g, "") || "15559115743",

  // The made-up phone (+1 xxx 555 01xx) and fixed code with which Google and Apple review the apps
  // (lib/reviewAccess.ts); without both = off.
  reviewPhone: process.env.REVIEW_PHONE?.replace(/[^\d+]/g, "") || undefined,
  reviewCode: process.env.REVIEW_CODE?.trim() || undefined,

  // Android builds (their versionCode) that must update, or should: lib/appVersion.ts.
  androidMinVersionCode: versionCode(process.env.ANDROID_MIN_VERSION_CODE),
  androidLatestVersionCode: versionCode(process.env.ANDROID_LATEST_VERSION_CODE),
  androidUpdateUrl:
    process.env.ANDROID_UPDATE_URL?.trim() || "https://play.google.com/store/apps/details?id=com.mensaju.app",

  // The same for iOS builds (their CFBundleVersion). Its App Store page doesn't exist yet: the site meanwhile.
  iosMinBuild: versionCode(process.env.IOS_MIN_BUILD),
  iosLatestBuild: versionCode(process.env.IOS_LATEST_BUILD),
  iosUpdateUrl: process.env.IOS_UPDATE_URL?.trim() || "https://mensaju.com",

  /** Error tracking (lib/errorTracking.ts); unset = off. */
  sentryDsn: process.env.SENTRY_DSN?.trim() || undefined,
  /** Set by Railway on its deploys (e.g. "production"). */
  railwayEnvironment: process.env.RAILWAY_ENVIRONMENT_NAME?.trim() || undefined,
};

/**
 * What production can't run without. Elsewhere they have local defaults or are only needed by the
 * feature that uses them (`required()`), but a production server missing one would start and then
 * fail on the first request that needs it, so server.ts refuses to start instead.
 */
export const REQUIRED_IN_PRODUCTION = [
  "MONGODB_URI",
  "REDIS_URL",
  "WEB_BASE_URL",
  "CLERK_SECRET_KEY",
  "CUSTOMER_JWT_SECRET",
  "ABLY_API_KEY",
  "S3_BUCKET",
  "S3_REGION",
] as const;

/** The variables of `REQUIRED_IN_PRODUCTION` that are not set (always none outside production). */
export function missingInProduction(environment: NodeJS.ProcessEnv = process.env): string[] {
  if (environment.NODE_ENV !== "production") return [];
  return REQUIRED_IN_PRODUCTION.filter((name) => !environment[name]?.trim());
}

/** A versionCode from the environment; unset or not a whole number = 0, which asks no build to update. */
function versionCode(value: string | undefined): number {
  const n = Number(value?.trim() || 0);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export { required };
