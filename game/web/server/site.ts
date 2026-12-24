import "server-only";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { env } from "./env";

/** The public address, for links in cards, QR codes and previews. Set SITE_URL in production. */
export async function siteUrl(): Promise<string> {
  if (env.siteUrl) return env.siteUrl;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:3000"}`;
}

/** What a chat app shows when somebody pastes a link. The picture is made from our own hero art by tools/share-image.mjs. */
export function preview(title: string, description: string, path?: string): Metadata {
  const images = [{ url: "/game/assets/images/share.jpg", width: 1200, height: 630, alt: "A pink auto-rickshaw with a wobbling orange jelly on its roof" }];
  const text = { title, description, images };
  return { openGraph: { ...text, type: "website", siteName: "The Great Indian Auto Chaos", ...(path && { url: path }) }, twitter: { ...text, card: "summary_large_image" } };
}

/** Reads something a page can do without. If the database is away the page still opens, with `fallback`. */
export async function quietly<T, F>(read: () => Promise<T>, fallback: F): Promise<T | F> {
  try {
    return await read();
  } catch (error) {
    console.error(JSON.stringify({ level: "error", event: "read_failed", message: String(error) }));
    return fallback;
  }
}
