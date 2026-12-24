import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { placeName, type RunResult } from "@auto-chaos/game-core";
import type { Challenge } from "@auto-chaos/shared";
import { ImageResponse } from "next/og";
import { renderSVG } from "uqr";
import { BRAND } from "@game/brand/brand";
import { points, seconds } from "@game/lib/format";
import { getChallenge } from "./challenges";
import { db } from "./db";

export type Card = { challenge: Challenge; result: RunResult; beaten: { crewName: string; by: number } | null };

/** Everything on the card comes from the stored server result. Player nicknames are never stored, so none can appear. */
export async function loadCard(id: string): Promise<Card | null> {
  const challenge = await getChallenge(id);
  if (!challenge || challenge.status === "cancelled") return null;
  const { query } = await db();
  const [row] = await query<{ result: RunResult; beat_name: string | null; beat_by: number | null }>(
    `select m.record->'result' as result, o.crew_name as beat_name, a.score_delta as beat_by
       from challenges c join game_matches m on m.id = c.source_match_id
       left join challenge_attempts a on a.rival_match_id = m.id and a.outcome = 'won'
       left join challenges o on o.id = a.challenge_id and o.status <> 'cancelled'
      where c.id = $1`,
    [id],
  );
  if (!row) return null;
  return { challenge, result: row.result, beaten: row.beat_name && row.beat_by ? { crewName: row.beat_name, by: row.beat_by } : null };
}

/** One friendly line about the run. It teases the auto and the jelly, never the players. */
export function funnyLine({ result, beaten }: Pick<Card, "result" | "beaten">): string {
  const s = result.stats;
  if (beaten) return "The jelly would like a rematch. The auto would not.";
  if (result.reason === "jelly_ejected") return "The jelly got off early. It had other plans.";
  if (result.reason === "time_up") return "They took the scenic route. All of it.";
  if (s.majorHits + s.minorHits === 0) return "Not one bump. The potholes are offended.";
  if (result.stability < 30) return "The jelly arrived. Technically.";
  if (s.majorHits + s.minorHits > 6) return "They found every pothole, so you don't have to.";
  return "Four friends, one steering wheel, many opinions.";
}

/** The card's font has Latin letters only. A name in another script is left off rather than drawn as empty boxes. */
export const printable = (name: string) => (/^[\p{Script=Latin}\p{Mark}\d\s'’.,!&()\-+#*]+$/u.test(name) ? name : "A rival crew");

const font = (weight: 600 | 800) => readFile(join(process.cwd(), `game/web/server/fonts/baloo-2-latin-${weight}-normal.woff`));
const svg = (code: string) => `data:image/svg+xml;base64,${Buffer.from(code).toString("base64")}`;
const jpg = async (name: string) => `data:image/jpeg;base64,${(await readFile(join(process.cwd(), `game/web/server/art/${name}.jpg`))).toString("base64")}`;
const wordmark = async () => `data:image/png;base64,${(await readFile(join(process.cwd(), "game/web/server/art/wordmark.png"))).toString("base64")}`;
/** The picture library cannot read WebP, so the card uses the PNG copy of the same crop. */
const brandMark = async () => (BRAND.places.share_card && !BRAND.testBlock && BRAND.logos.full ? `data:image/png;base64,${(await readFile(join(process.cwd(), "public/game/brand/noklu-logo.png"))).toString("base64")}` : null);

export type Shape = "wide" | "story";
export type Ending = "won" | "arrived" | "fell";

/** What the card says first, and which picture from the game goes with it. */
export function verdict({ result, beaten }: Pick<Card, "result" | "beaten">): { ending: Ending; words: string } {
  if (beaten) return { ending: "won", words: `Beat ${printable(beaten.crewName)}` };
  if (result.reason === "destination") return { ending: "arrived", words: "We made it!" };
  if (result.reason === "jelly_ejected") return { ending: "fell", words: "Jelly overboard!" };
  return { ending: "fell", words: "So close!" };
}

const INK = "#241547";
const fit = (text: string, big: number, room: number) => Math.min(big, Math.round((room / Math.max(text.length, 1)) * 1.85));

export async function drawCard(card: Card, url: string, headers: Record<string, string>, shape: Shape = "wide"): Promise<Response> {
  const { challenge, beaten } = card;
  const story = shape === "story";
  const [width, height] = story ? [1080, 1920] : [1200, 630];
  const { ending, words } = verdict(card);
  const name = printable(challenge.crewName);
  const [art, title, mark] = await Promise.all([jpg(`${story ? "story" : "card"}-${ending}`), wordmark(), brandMark()]);
  const column = story ? 960 : 610;
  const under = beaten ? `${points(beaten.by)} more` : `in ${seconds(challenge.durationMs)}`;
  const box = { display: "flex", flexDirection: "column", border: `7px solid ${INK}`, borderRadius: 30, boxShadow: "0 10px 0 #120829" } as const;
  const board = (
    <div style={{ ...box, width: column, background: "#c2145c", color: "#fff", padding: story ? "20px 40px 26px" : "12px 28px 16px", alignItems: story ? "center" : "flex-start" }}>
      <div style={{ fontSize: fit(name, story ? 54 : 38, column - 80), fontWeight: 600, lineHeight: 1.1 }}>{name}</div>
      <div style={{ fontSize: fit(words, story ? 124 : 84, column - 80), fontWeight: 800, lineHeight: 1, whiteSpace: "nowrap" }}>{words}</div>
    </div>
  );
  const score = (
    <div style={{ ...box, width: column, background: "#ffb21a", color: INK, padding: story ? "14px 40px 22px" : "8px 28px 14px", alignItems: story ? "center" : "flex-start" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ fontSize: story ? 220 : 146, fontWeight: 800, lineHeight: 0.92 }}>{points(challenge.score)}</div>
        <div style={{ display: "flex", flexDirection: "column", marginLeft: story ? 30 : 18, fontSize: story ? 44 : 29, fontWeight: 600, lineHeight: 1.05, whiteSpace: "nowrap" }}>
          <span>points</span>
          <span>{under}</span>
        </div>
      </div>
      <div style={{ fontSize: story ? 42 : 29, fontWeight: 800, lineHeight: 1.1 }}>{printable(placeName(challenge.mapId))}</div>
    </div>
  );
  const code = story ? 220 : 142;
  const scan = (
    <div style={{ ...box, flexDirection: "row", alignItems: "center", width: column, background: "#fff4df", color: INK, padding: story ? 20 : 10 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" src={svg(renderSVG(url, { border: 2, ecc: "M" }))} width={code} height={code} style={{ borderRadius: 12 }} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: story ? 30 : 20 }}>
        <div style={{ fontSize: story ? 58 : 39, fontWeight: 800, lineHeight: 1 }}>Can your crew beat it?</div>
        <div style={{ fontSize: story ? 34 : 24, fontWeight: 600, lineHeight: 1.15, marginTop: 8, color: "#4b3b73" }}>{funnyLine(card)}</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {mark && story && <img alt="" src={mark} width={170} height={170} style={{ marginLeft: 26, marginRight: 12 }} />}
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width, height, display: "flex", fontFamily: "Baloo", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" src={art} width={width} height={height} style={{ position: "absolute", top: 0, left: 0 }} />
        {story ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", width, height, padding: "80px 60px 90px" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" src={title} width={440} height={294} style={{ marginBottom: 34 }} />
              {board}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {score}
              <div style={{ height: 34 }} />
              {scan}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", justifyContent: "space-between", width, height, padding: "24px 26px 32px 28px" }}>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              {board}
              {score}
              {scan}
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", justifyContent: "space-between" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" src={title} width={330} height={221} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {mark && <img alt="" src={mark} width={112} height={112} />}
            </div>
          </div>
        )}
      </div>
    ),
    { width, height, headers, fonts: [{ name: "Baloo", data: await font(600), weight: 600 }, { name: "Baloo", data: await font(800), weight: 800 }] },
  );
}
