import type { MetadataRoute } from "next";
import { COMPARISONS } from "../lib/comparisons";
import { siteUrl } from "../lib/siteUrl";

export const dynamic = "force-dynamic";

/** The public pages. Accounts' own links (/m/…) are found from where they are shared. */
const PAGES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/pricing", priority: 0.8 },
  { path: "/directory", priority: 0.7 },
  { path: "/docs", priority: 0.6 },
  { path: "/terms", priority: 0.3 },
  { path: "/privacy", priority: 0.3 },
  { path: "/delete-account", priority: 0.3 },
  ...COMPARISONS.map((comparison) => ({ path: `/compare/${comparison.slug}`, priority: 0.5 })),
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return PAGES.map(({ path, priority }) => ({ url: new URL(path, base).toString(), priority }));
}
