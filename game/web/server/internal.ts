import "server-only";
import { verifyRequest } from "@auto-chaos/shared/signing";
import { readText } from "./body";
import { env } from "./env";

/** Runs `handle` only for requests signed by our own game server. */
export async function fromGameServer(request: Request, handle: (body: unknown) => Promise<Response>): Promise<Response> {
  if (env.internalSecret.length < 32) return Response.json({ error: "not_set_up" }, { status: 503 });
  const body = await readText(request, 64_000);
  if (body === null || !verifyRequest(env.internalSecret, request.method, new URL(request.url).pathname, body, request.headers)) return Response.json({ error: "not_allowed" }, { status: 401 });
  try {
    return await handle(body ? JSON.parse(body) : null);
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: "bad_payload" }, { status: 400 });
    console.error(JSON.stringify({ level: "error", event: "internal_api_failed", message: String(error) }));
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
