import { claimChallenge } from "@game/server/challenges";
import { fromGameServer } from "@game/server/internal";

/** The game server asks for the real challenge when a room is made for it. */
export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  fromGameServer(request, async () => {
    const challenge = await claimChallenge((await params).id);
    return challenge ? Response.json(challenge) : Response.json({ error: "not_found" }, { status: 404 });
  });
