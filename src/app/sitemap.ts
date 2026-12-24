import type { MetadataRoute } from "next";
import { legalLinks } from "@/content/campaign";
import { game } from "@/content/game";
import { indexable, siteUrl } from "@/lib/site";

/** The home page, the game, and any legal page that lives on this site. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!indexable) return [];
  const legal = legalLinks.flatMap(({ href }) => (href?.startsWith("/") ? [href] : []));
  return ["/", game.href, game.explore, ...legal].map((path) => ({ url: `${siteUrl}${path}` }));
}
