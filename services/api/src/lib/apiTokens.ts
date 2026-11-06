import { createHash, randomBytes } from "node:crypto";

export const API_TOKEN_PREFIX = "snd_";

export function hashApiToken(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

/** Generates a new secret. 256 bits of randomness, so a fast hash is sufficient for storage. */
export function generateApiTokenSecret(): { secret: string; prefix: string; tokenHash: string } {
  const secret = `${API_TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
  return { secret, prefix: secret.slice(0, 12), tokenHash: hashApiToken(secret) };
}

export function looksLikeApiToken(token: string): boolean {
  return token.startsWith(API_TOKEN_PREFIX);
}
