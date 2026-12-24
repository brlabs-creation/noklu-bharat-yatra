/**
 * Previews show labelled sample content. The live site shows only what NoKlu has confirmed.
 * On by default in development, off in every production build unless SITE_PREVIEW is 1. Fixed at build time.
 */
export const showSamples = process.env.SITE_PREVIEW ? process.env.SITE_PREVIEW === "1" : process.env.NODE_ENV !== "production";
