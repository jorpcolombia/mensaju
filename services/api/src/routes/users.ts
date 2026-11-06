import { Router, type Router as ExpressRouter } from "express";
import { Organization, OrganizationMember } from "@messages/db";
import type { MeResponse } from "@messages/shared-types";
import { requireOrgSession } from "../middleware/auth.js";
import { loadUser } from "../middleware/userContext.js";
import { listUserAccounts } from "../lib/accessControl.js";
import { toMyAccountDtos } from "../lib/accountPresenter.js";
import { toOrganizationDto, toUserDto } from "../lib/dto.js";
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
    const orgById = new Map(organizations.map((o) => [String(o._id), o]));

    const body: MeResponse = {
      user: toUserDto(req.user!),
      memberships: memberships.flatMap((m) => {
        const organization = orgById.get(String(m.organizationId));
        return organization ? [{ organization: toOrganizationDto(organization), role: m.role }] : [];
      }),
      accounts: await toMyAccountDtos(await listUserAccounts(req.user!._id)),
    };
    res.json(body);
  }),
);
