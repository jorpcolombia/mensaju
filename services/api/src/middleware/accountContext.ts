import type { NextFunction, Request, Response } from "express";
import type { HydratedDocument } from "mongoose";
import { Types } from "mongoose";
import { Account } from "@messages/db";
import type { AccountDoc } from "@messages/db";
import { getUserAccountAccess, type AccountAccessInfo } from "../lib/accessControl.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      account?: HydratedDocument<AccountDoc>;
      accountAccess?: AccountAccessInfo;
    }
  }
}

/**
 * Loads `req.params[param]` (default `id`) as an account and checks the signed-in user (call
 * after loadUser) can reach it. With `manage: true` the user must be able to administer it
 * (organization admin, or the owner of an individual account).
 *
 * Responds 404 both for unknown accounts and for ones the user has no access to at all, so
 * account ids can't be probed; 403 when they can see it but may not manage it.
 */
export function loadAccount(opts: { manage?: boolean; param?: string } = {}) {
  const param = opts.param ?? "id";
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params[param];
      if (!id || !Types.ObjectId.isValid(id)) return res.status(404).json({ error: "not_found" });
      const account = await Account.findById(id);
      if (!account) return res.status(404).json({ error: "not_found" });

      const access = await getUserAccountAccess(req.user!._id, account, account._id);
      if (!access) return res.status(404).json({ error: "not_found" });
      if (opts.manage && !access.canManage) return res.status(403).json({ error: "forbidden" });

      req.account = account;
      req.accountAccess = access;
      next();
    } catch (err) {
      next(err);
    }
  };
}
