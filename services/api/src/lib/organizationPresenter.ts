import type { HydratedDocument } from "mongoose";
import type { OrganizationDoc } from "@messages/db";
import type { Organization } from "@messages/shared-types";
import { avatarUrlFor } from "./avatars.js";
import { toOrganizationDto } from "./dto.js";

/** Organization DTO with a fresh photo URL. */
export async function presentOrganization(doc: HydratedDocument<OrganizationDoc>): Promise<Organization> {
  return { ...toOrganizationDto(doc), avatarUrl: await avatarUrlFor(doc) };
}
