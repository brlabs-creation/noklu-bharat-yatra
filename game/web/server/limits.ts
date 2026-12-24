import "server-only";
import { headers } from "next/headers";

type Bucket = { tokens: number; at: number };
const buckets = new Map<string, Bucket>();

/** Allows `perMinute` calls for each address and purpose. Counts live in this process. */
export function allow(key: string, perMinute: number, now = Date.now()): boolean {
  if (buckets.size > 10000) for (const [k, b] of buckets) if (now - b.at > 60_000) buckets.delete(k);
  const b = buckets.get(key) ?? { tokens: perMinute, at: now };
  b.tokens = Math.min(perMinute, b.tokens + ((now - b.at) / 60_000) * perMinute);
  b.at = now;
  buckets.set(key, b);
  if (b.tokens < 1) return false;
  b.tokens--;
  return true;
}

/** The last address in the list was added by our own host, so a visitor cannot choose it. */
export async function visitor(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}
