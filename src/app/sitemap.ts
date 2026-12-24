import type { MetadataRoute } from "next";
import { legalLinks } from "@/content/campaign";
import { indexable, siteUrl } from "@/lib/site";

/** The home page, and any legal page that lives on this site. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!indexable) return [];
  const legal = legalLinks.flatMap(({ href }) => (href?.startsWith("/") ? [href] : []));
  return ["/", ...legal].map((path) => ({ url: `${siteUrl}${path}` }));
}
