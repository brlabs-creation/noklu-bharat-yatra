import "server-only";
import { createHmac } from "node:crypto";
import { isIPv4, isIPv6 } from "node:net";
import { headers } from "next/headers";

/**
 * A code for the visitor's address, for rate limiting. The address itself is never stored or logged.
 *
 * On trust: this is only as good as whoever wrote the header. Vercel overwrites x-forwarded-for with the real
 * address, so a visitor cannot forge it there. A proxy that appends puts the address it saw last, so the last
 * one is read. On a server with no proxy in front, visitors can write anything here and only the limit per
 * order still holds.
 */
export async function visitorCode() {
  const forwarded = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  return createHmac("sha256", process.env.RATE_LIMIT_SECRET!).update(network(forwarded)).digest("hex");
}

/** One IPv6 home or phone owns billions of addresses, all with the same first half, so only that half counts. */
export function network(address: string) {
  const v4 = address.replace(/^::ffff:/i, "");
  if (isIPv4(v4)) return v4;
  // Everyone without a readable address shares one allowance.
  if (!isIPv6(address)) return "unknown";
  const [left, right] = address.split("::").map((half) => half.split(":").filter(Boolean));
  const groups = right ? [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right] : left;
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(":");
}
