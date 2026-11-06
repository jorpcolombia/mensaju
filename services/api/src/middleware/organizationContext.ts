import type { NextFunction, Request, Response } from "express";
import type { HydratedDocument } from "mongoose";
import { Types } from "mongoose";
import { Organization, OrganizationMember } from "@messages/db";
import type { OrganizationDoc, OrgRole } from "@messages/db";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      organization?: HydratedDocument<OrganizationDoc>;
      orgRole?: OrgRole;
    }
  }
}

/**
 * Loads `:id` as an organization the signed-in user (call after loadUser) belongs to. With
 * `admin: true` the user must be one of its admins. Non-members get 404 so organization
 * ids can't be probed; members without the needed role get 403.
 */
export function loadOrganization(opts: { admin?: boolean } = {}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id;
      if (!id || !Types.ObjectId.isValid(id)) return res.status(404).json({ error: "not_found" });

      const membership = await OrganizationMember.findOne({
        organizationId: id,
        userId: req.user!._id,
      });
      if (!membership) return res.status(404).json({ error: "not_found" });
      if (opts.admin && membership.role !== "admin") return res.status(403).json({ error: "forbidden" });

      const organization = await Organization.findById(id);
      if (!organization) return res.status(404).json({ error: "not_found" });

      req.organization = organization;
      req.orgRole = membership.role;
      next();
    } catch (err) {
      next(err);
    }
  };
}
