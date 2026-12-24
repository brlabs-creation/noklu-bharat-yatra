import "server-only";
import { isAbsolute, join } from "node:path";

const whole = (name: string, fallback: number, min: number, max: number) => {
  const value = process.env[name] ? Number(process.env[name]) : fallback;
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${name} must be a whole number from ${min} to ${max}`);
  return value;
};

/** Read when used, not when imported, so a build needs no secrets. See .env.example. */
export const env = {
  /** A Postgres address, for example Supabase's. Empty means the built-in database in a local folder. */
  get databaseUrl() {
    return process.env.DATABASE_URL ?? "";
  },
  get localDatabaseDir() {
    const dir = process.env.LOCAL_DATABASE_DIR || "data/database";
    return dir === "memory://" || isAbsolute(dir) ? dir : join(/*turbopackIgnore: true*/ process.cwd(), dir);
  },
  get internalSecret() {
    return process.env.INTERNAL_SECRET ?? "";
  },
  get siteUrl() {
    return (process.env.SITE_URL ?? "").replace(/\/$/, "");
  },
  get challengeDays() {
    return whole("CHALLENGE_DAYS", 7, 1, 90);
  },
  get analyticsDays() {
    return whole("ANALYTICS_DAYS", 90, 1, 730);
  },
  get posthog() {
    return { key: process.env.POSTHOG_KEY ?? "", host: (process.env.POSTHOG_HOST || "https://eu.i.posthog.com").replace(/\/$/, "") };
  },
};
