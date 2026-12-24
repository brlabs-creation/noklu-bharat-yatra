import { parseEvent } from "@auto-chaos/shared/analytics";
import { recordEvent } from "@game/server/events";
import { fromGameServer } from "@game/server/internal";

export const POST = (request: Request) =>
  fromGameServer(request, async (body) => {
    if (!Array.isArray(body) || body.length > 200) return Response.json({ error: "bad_payload" }, { status: 400 });
    const events = body.map(parseEvent).filter((e) => e !== null);
    for (const event of events) await recordEvent(event);
    return Response.json({ stored: events.length });
  });
