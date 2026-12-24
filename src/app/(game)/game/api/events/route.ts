import { BROWSER_EVENTS, parseEvent, type BrowserEvent } from "@auto-chaos/shared/analytics";
import { readText } from "@game/server/body";
import { recordEvent } from "@game/server/events";
import { allow, visitor } from "@game/server/limits";

/** Product events from the browser. Anything a server can see for itself is refused here. */
export async function POST(request: Request) {
  if (!allow(`events:${await visitor()}`, 60)) return new Response(null, { status: 429 });
  const text = await readText(request, 2000);
  if (text === null) return new Response(null, { status: 413 });
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const event = parseEvent(raw);
  if (!event || !BROWSER_EVENTS.includes(event.name as BrowserEvent)) return new Response(null, { status: 400 });
  await recordEvent(event);
  return new Response(null, { status: 204 });
}
