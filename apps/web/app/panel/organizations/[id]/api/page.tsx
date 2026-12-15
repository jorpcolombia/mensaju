"use client";

import { ApiDocs } from "../../../../../components/ApiDocs";
import { useOrganizationSettings } from "../../../../../components/settings/OrganizationSettings";

export default function OrganizationApiDocsPage() {
  const { organization } = useOrganizationSettings();
  return <ApiDocs organizationId={organization.id} />;
}
