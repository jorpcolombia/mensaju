import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/siteUrl";

// Read at each request, like the pages: WEB_BASE_URL is the deployment's.
export const dynamic = "force-dynamic";

/** Search engines get the public pages; what needs a session, and the API, are not for them. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/conversations", "/panel", "/account", "/admin", "/invites", "/qr"],
    },
    sitemap: new URL("/sitemap.xml", siteUrl()).toString(),
  };
}
