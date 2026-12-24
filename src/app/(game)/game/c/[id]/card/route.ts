import { drawCard, loadCard } from "@game/server/card";
import { allow, visitor } from "@game/server/limits";
import { quietly, siteUrl } from "@game/server/site";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!allow(`card:${await visitor()}`, 40)) return new Response(null, { status: 429 });
  const { id } = await params;
  const card = await quietly(() => loadCard(id), null);
  if (!card) return new Response(null, { status: 404 });
  const headers: Record<string, string> = { "cache-control": "public, max-age=300" };
  const ask = new URL(request.url).searchParams;
  // `?shape=story` is the tall version for Instagram and WhatsApp stories.
  const shape = ask.get("shape") === "story" ? "story" : "wide";
  if (ask.has("save")) headers["content-disposition"] = `attachment; filename="auto-chaos-${shape === "story" ? "story" : "challenge"}.png"`;
  return drawCard(card, `${await siteUrl()}/game/c/${id}`, headers, shape);
}
