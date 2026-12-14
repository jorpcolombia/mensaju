import type { NextFunction, Request, Response } from "express";
import { Admin } from "@messages/db";
import type { HydratedDocument } from "mongoose";
import type { UserDoc, AdminDoc } from "@messages/db";
import { rememberLanguage } from "../lib/language.js";
import { ensureUser } from "../lib/users.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: HydratedDocument<UserDoc>;
      admin?: HydratedDocument<AdminDoc>;
    }
  }
}

/**
 * Loads the `users` doc for the verified Clerk user, creating it on first use if the Clerk
 * webhook has not delivered it yet. Call after requireOrgSession().
 */
export async function loadUser(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await ensureUser(req.clerkUserId!);
    if (!user) {
      return res.status(403).json({ error: "no_user_record" });
    }
    await rememberLanguage(user, req);
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Loads (creating on first use) the `admins` doc for the verified Clerk user. The doc is
 * only a stable id for audit-log references; authority comes from `config/admins.ts`,
 * which requireAdminSession() already enforced.
 */
export async function loadAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const admin = await Admin.findOneAndUpdate(
      { clerkUserId: req.clerkUserId },
      { $setOnInsert: { clerkUserId: req.clerkUserId, displayName: req.clerkUserId } },
      { upsert: true, new: true },
    );
    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}
