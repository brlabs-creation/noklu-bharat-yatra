import { showSamples } from "./preview";

/** The public address, such as "https://example.com". Null until SITE_URL is set. A value that is not a full address stops the build. */
export const siteUrl = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : null;

/** Search engines stay away unless this is the real site showing real content. */
export const indexable = siteUrl !== null && !showSamples;
