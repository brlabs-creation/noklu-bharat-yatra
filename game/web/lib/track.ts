import type { BrowserEvent, EventProps } from "@auto-chaos/shared/analytics";

export type DeviceClass = "phone" | "tablet" | "desktop";

export function deviceClass(): DeviceClass {
  if (!matchMedia("(pointer: coarse)").matches) return "desktop";
  return Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";
}

const tidy = (value: string | null | undefined) => (value ?? "").toLowerCase().replace(/[^\w.:-]/g, "-").slice(0, 64);

/** Where this visit came from. Kept in memory only, so it ends with the page. */
let origin: { source: string; campaign: string } | null = null;
function from() {
  if (origin) return origin;
  const q = new URLSearchParams(location.search);
  let referrer = "";
  try {
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    referrer = host === location.hostname ? "" : host;
  } catch {}
  return (origin = { source: tidy(q.get("utm_source") || referrer || "direct"), campaign: tidy(q.get("utm_campaign") || q.get("event")) });
}

/** The website counts nothing until NoKlu agrees to it, so neither does the game. Fixed when the site is built. */
export const COUNTING = process.env.NEXT_PUBLIC_GAME_COUNTS === "1";

/** Counts a step anonymously. No cookie, no identifier, and nothing at all for visitors who ask not to be tracked. */
export function track<N extends BrowserEvent>(name: N, props: EventProps<N>) {
  if (!COUNTING) return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl || nav.doNotTrack === "1") return;
  const { source, campaign } = from();
  const body = JSON.stringify({ name, props, source, ...(campaign ? { campaign } : {}), device: deviceClass() });
  try {
    if (!navigator.sendBeacon("/game/api/events", body)) void fetch("/game/api/events", { method: "POST", body, keepalive: true }).catch(() => {});
  } catch {}
}
