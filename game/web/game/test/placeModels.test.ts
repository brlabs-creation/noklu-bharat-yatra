import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PLACES } from "@auto-chaos/game-core";
import { describe, expect, it } from "vitest";

const folder = fileURLToPath(new URL("../../../../public/game/assets/models/", import.meta.url));
/** Which file holds each model, read from the headers of the real files. */
const home = new Map<string, string>();
for (const file of readdirSync(folder).filter((f) => f.endsWith(".glb"))) {
  const bytes = readFileSync(folder + file);
  const json = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))) as { nodes: { name: string; mesh?: number }[] };
  for (const n of json.nodes) if (n.mesh !== undefined) home.set(n.name.replace(/:.*/, ""), file.slice(0, -4));
}

describe("the models of every place", () => {
  it.each(PLACES.map((p) => [p.id, p] as const))("%s only uses models that it also loads", (_, place) => {
    const { packs, trees, bushes, far, crop, buildings, stalls, props, overhead, landmark } = place.scenery;
    const loaded = new Set<string>(["auto", "jellies", "hazards", "roadside", "treats", ...packs]);
    const needed = [...trees, ...bushes, ...far, ...buildings, ...stalls, ...props, landmark, place.treat.model, ...(crop ? [crop] : []), ...(overhead ? [overhead] : [])];
    expect(needed.filter((m) => !loaded.has(home.get(m) ?? "no file"))).toEqual([]);
  });
});
