import { CHALLENGE_ID, type MatchRecord } from "@auto-chaos/shared";
import { z } from "zod";
import { acceptMatch } from "@game/server/challenges";
import { fromGameServer } from "@game/server/internal";

const count = z.int().nonnegative();
const payload = z.object({
  record: z.looseObject({
    matchId: z.uuid(),
    roomIdHash: z.string(),
    rulesetVersion: z.string().max(40),
    mapId: z.string().max(40),
    seed: z.string().max(12),
    startedAt: count,
    endedAt: count,
    crew: z.array(z.looseObject({ role: z.string(), autopilotTicks: count })).length(4),
    result: z.looseObject({ score: count, durationMs: z.number().nonnegative(), reason: z.enum(["destination", "jelly_ejected", "time_up"]) }),
  }),
  attempt: z.object({ challengeId: z.string().regex(CHALLENGE_ID), crewName: z.string().min(1).max(24) }).nullable(),
});

export const POST = (request: Request) =>
  fromGameServer(request, async (body) => {
    const parsed = payload.safeParse(body);
    if (!parsed.success) return Response.json({ error: "bad_payload" }, { status: 400 });
    return Response.json(await acceptMatch(parsed.data.record as unknown as MatchRecord, parsed.data.attempt));
  });
