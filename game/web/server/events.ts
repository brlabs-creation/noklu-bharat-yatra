import "server-only";
import type { EventMessage, EventName } from "@auto-chaos/shared/analytics";
import { COUNTING } from "@game/lib/track";
import { db, json } from "./db";
import { env } from "./env";

/** Stores one checked event. Analytics must never break the page or the match that caused it. */
export async function recordEvent<N extends EventName>(event: EventMessage<N>): Promise<void> {
  if (!COUNTING) return;
  try {
    const { query } = await db();
    await query("insert into analytics_events (name, props, source, campaign, device) values ($1, $2::text::jsonb, $3, $4, $5)", [event.name, json(event.props), event.source || null, event.campaign || null, event.device ?? null]);
    if (Math.random() < 0.01) await query("delete from analytics_events where created_at < now() - make_interval(days => $1)", [env.analyticsDays]);
  } catch (error) {
    console.error(JSON.stringify({ level: "error", event: "analytics_not_stored", name: event.name, message: String(error) }));
  }
  if (env.posthog.key) void forward(event);
}

/** Optional copy to PostHog. No person profiles, no address, and rooms instead of people as the identity. */
async function forward(event: EventMessage) {
  const props = event.props as Record<string, unknown>;
  try {
    await fetch(`${env.posthog.host}/i/v0/e/`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        api_key: env.posthog.key,
        event: event.name,
        distinct_id: typeof props.room_id_hash === "string" ? props.room_id_hash : "web",
        properties: { ...props, source: event.source, campaign: event.campaign, device_class: event.device, $process_person_profile: false, $ip: "0.0.0.0", $geoip_disable: true },
      }),
    });
  } catch (error) {
    console.error(JSON.stringify({ level: "warn", event: "posthog_failed", message: String(error) }));
  }
}
