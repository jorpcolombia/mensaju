import { Router, type Router as ExpressRouter } from "express";
import { Organization, OrganizationMember } from "@messages/db";
import type { MeResponse } from "@messages/shared-types";
import { requireOrgSession } from "../middleware/auth.js";
import { loadUser } from "../middleware/userContext.js";
import { listUserAccounts } from "../lib/accessControl.js";
import { toMyAccountDtos } from "../lib/accountPresenter.js";
import { presentOrganization } from "../lib/organizationPresenter.js";
import { toUserDto } from "../lib/dto.js";
import { syncUser } from "../lib/users.js";
import { asyncHandler } from "../lib/asyncHandler.js";

export const usersRouter: ExpressRouter = Router();

/** The signed-in user with their organizations (and role in each) and every account they can reach. */
usersRouter.get(
  "/me",
  requireOrgSession(),
  loadUser,
  asyncHandler(async (req, res) => {
    const memberships = await OrganizationMember.find({ userId: req.user!._id });
    const organizations = await Organization.find({
      _id: { $in: memberships.map((m) => m.organizationId) },
    });
    const orgDtos = await Promise.all(organizations.map(presentOrganization));
    const orgById = new Map(orgDtos.map((o) => [o.id, o]));

    const body: MeResponse = {
      user: toUserDto(req.user!),
      memberships: memberships.flatMap((m) => {
        const organization = orgById.get(String(m.organizationId));
        return organization ? [{ organization, role: m.role }] : [];
      }),
      accounts: await toMyAccountDtos(await listUserAccounts(req.user!._id)),
    };
    res.json(body);
  }),
);

/** Re-reads the caller's name and photo from Clerk, right after they change them there. */
usersRouter.post(
  "/me/sync",
  requireOrgSession(),
  loadUser,
  asyncHandler(async (req, res) => {
    await syncUser(req.user!);
    res.json({ user: toUserDto(req.user!) });
  }),
);
