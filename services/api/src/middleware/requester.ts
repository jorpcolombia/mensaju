import type { NextFunction, Request, Response } from "express";
import type { HydratedDocument } from "mongoose";
import { verifyToken } from "@clerk/backend";
import { Account, ApiToken, Customer } from "@messages/db";
import type { AccountDoc, ApiTokenDoc } from "@messages/db";
import { env } from "../env.js";
import { verifyCustomerToken } from "../lib/customerSession.js";
import { isCustomerDeleted } from "../lib/customerData.js";
import { hashApiToken, looksLikeApiToken } from "../lib/apiTokens.js";
import { limitIdentity } from "../lib/httpRateLimit.js";
import { redis } from "../lib/redis.js";
import { rememberLanguage } from "../lib/language.js";
import { ensureUser } from "../lib/users.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set when the request authenticated with an account API token. */
      apiToken?: HydratedDocument<ApiTokenDoc>;
      /** The account an API token belongs to. */
      apiAccount?: HydratedDocument<AccountDoc>;
    }
  }
}

export function bearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return undefined;
  return header.slice("Bearer ".length);
}

const LAST_USED_GRANULARITY_MS = 60_000;

/**
 * Conversations/messages/Ably-token endpoints are shared between the staff surface
 * and the customer surface. This middleware accepts any of:
 *   - an account API token ("snd_…")   -> sets req.apiToken + req.apiAccount
 *   - a Clerk session                  -> sets req.user
 *   - a customer JWT                   -> sets req.customerId
 * and sets exactly one of those.
 */
export async function resolveRequester(req: Request, res: Response, next: NextFunction) {
  // Two routers share "/conversations", so a request may come through here twice.
  if (req.user || req.apiToken || req.customerId) return next();

  const token = bearerToken(req);
  if (!token) {
    return res.status(401).json({ error: "unauthenticated" });
  }

  if (looksLikeApiToken(token)) {
    try {
      const apiToken = await ApiToken.findOne({ tokenHash: hashApiToken(token) });
      if (
        !apiToken ||
        apiToken.revokedAt ||
        (apiToken.expiresAt && apiToken.expiresAt.getTime() <= Date.now())
      ) {
        return res.status(401).json({ error: "invalid_api_token" });
      }
      const account = await Account.findById(apiToken.accountId);
      if (!account) return res.status(401).json({ error: "invalid_api_token" });

      if (
        !apiToken.lastUsedAt ||
        Date.now() - apiToken.lastUsedAt.getTime() > LAST_USED_GRANULARITY_MS
      ) {
        void ApiToken.updateOne({ _id: apiToken._id }, { lastUsedAt: new Date() }).catch(() => {});
      }
      req.apiToken = apiToken;
      req.apiAccount = account;
      return limitIdentity(`token:${apiToken._id}`, req, res, next);
    } catch (err) {
      return next(err);
    }
  }

  if (env.clerkSecretKey) {
    try {
      const { sub } = await verifyToken(token, { secretKey: env.clerkSecretKey });
      const user = await ensureUser(sub);
      if (user) {
        await rememberLanguage(user, req);
        req.clerkUserId = sub;
        req.user = user;
        return limitIdentity(`user:${sub}`, req, res, next);
      }
    } catch {
      // fall through to customer-token attempt
    }
  }

  try {
    req.customerId = verifyCustomerToken(token);
  } catch {
    return res.status(401).json({ error: "invalid_session" });
  }
  // Deleting their data ends every session they had.
  try {
    if (await isCustomerDeleted(req.customerId)) {
      req.customerId = undefined;
      return res.status(401).json({ error: "invalid_session" });
    }
  } catch (err) {
    return next(err);
  }
  await rememberSeen(req.customerId).catch(() => {});
  return limitIdentity(`customer:${req.customerId}`, req, res, next);
}

/** Keeps when a customer last used the app, writing it at most once a minute. */
async function rememberSeen(customerId: string): Promise<void> {
  const fresh = await redis.set(`customer:seen:${customerId}`, "1", "EX", 60, "NX");
  if (fresh) await Customer.updateOne({ _id: customerId }, { lastSeenAt: new Date() });
}

/** True for a signed-in user or an API token (as opposed to a customer). */
export function isStaff(req: Request): boolean {
  return Boolean(req.user || req.apiToken);
}
