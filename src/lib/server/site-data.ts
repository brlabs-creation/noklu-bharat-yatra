import "server-only";
import { cacheLife } from "next/cache";
import { dares, faqs, postcards, preorders, route, type Dare, type Faq, type Milestone, type Postcard, type Stop } from "@/content/campaign";
import { showSamples } from "@/lib/preview";
import { canRead, readRows } from "./supabase";

export type SiteData = {
  /** Null: say pre-orders are coming soon. */
  preorders: { count: number; updatedAt: string | null; milestones: readonly Milestone[]; sample: boolean } | null;
  /** Null: say the city list is coming. Otherwise at least two stops, and `current` is the city the auto is in, or -1 before it sets off. */
  route: { stops: readonly Stop[]; current: number; updatedAt: string | null; sample: boolean } | null;
  postcards: { cards: readonly Postcard[]; sample: boolean };
  faqs: readonly Faq[];
  dares: { wall: readonly Dare[]; sample: boolean };
  daresOpen: boolean;
  /** No database, so an order is not really checked and a dare goes nowhere. */
  daresPreview: boolean;
};

/** Everything on the page that the team can change. Never throws. The route plan is the one sample the live site shows. */
export async function getSiteData(): Promise<SiteData> {
  "use cache";
  if (!canRead()) {
    // Only a new build can change this.
    cacheLife("max");
    return fromContent();
  }

  const { data, complete } = await fromDatabase();
  // A minute after an edit the next visit asks for it, and nobody is served anything older than five. Expiring
  // sooner than that would take the page out of the static build. After a failed read, try again almost at once.
  if (complete) cacheLife({ stale: 300, revalidate: 60, expire: 300 });
  else cacheLife({ stale: 300, revalidate: 10, expire: 300 });
  return data;
}

function fromContent(): SiteData {
  const shown = (piece: { sample: boolean }) => !piece.sample || showSamples;
  return {
    preorders: shown(preorders) ? { count: preorders.count, updatedAt: null, milestones: preorders.milestones, sample: preorders.sample } : null,
    // The route plan is up on the live site too, marked as a plan. Without a database nobody can say where the auto is.
    route: { stops: route.stops, current: shown(route) ? route.current : -1, updatedAt: null, sample: route.sample },
    postcards: shown(postcards) ? postcards : { cards: [], sample: false },
    faqs: faqs.filter((faq) => faq.answer || showSamples),
    dares: shown(dares) ? { wall: dares.wall, sample: dares.sample } : { wall: [], sample: false },
    // Without a database nothing can be sent, so only a preview opens the box.
    daresOpen: showSamples,
    daresPreview: showSamples,
  };
}

type StatusRow = { preorder_count: number | null; preorder_updated_at: string | null; current_stop: number | null; stop_updated_at: string | null; dares_open: boolean };
type StopRow = { position: number; city: string; lat: number; lon: number; date_label: string; happening: string };
type PostcardRow = {
  id: string; city: string; happened_on: string; note: string;
  photo_path: string | null; photo_width: number; photo_height: number; photo_alt: string;
};
type DareRow = { body: string; became: Dare["became"] | null };

async function fromDatabase(): Promise<{ data: SiteData; complete: boolean }> {
  const pieces = await Promise.all([
    read<StatusRow>("site_status?select=preorder_count,preorder_updated_at,current_stop,stop_updated_at,dares_open"),
    read<Milestone>("milestones?select=goal,reward&order=goal"),
    read<StopRow>("stops?select=position,city,lat,lon,date_label,happening&order=position"),
    read<PostcardRow>("postcards?select=id,city,happened_on,note,photo_path,photo_width,photo_height,photo_alt&order=happened_on.desc"),
    read<{ question: string; answer: string }>("faqs?select=question,answer&order=position"),
    // shortcut: Supabase returns 1,000 rows at most, add pages if the wall ever gets that long. The ids are random,
    // so this order is steady and says nothing about who wrote when.
    read<DareRow>("approved_dares?select=body,became&order=id"),
  ]);
  const [status, milestones, { rows: stops }, cards, answers, wall] = pieces;
  const now = status.rows.at(0);

  const current = stops.findIndex((stop) => stop.position === now?.current_stop);
  // The status can be missing, or name a stop that is not published. The page must then neither guess a city nor say
  // the trip has not begun.
  const known = current > -1 || now?.current_stop === null;

  return {
    complete: pieces.every((piece) => piece.fresh),
    data: {
      preorders: now && now.preorder_count !== null
        ? { count: now.preorder_count, updatedAt: now.preorder_updated_at, milestones: milestones.rows, sample: false }
        : null,
      route: now && known && stops.length > 1
        ? {
            stops: stops.map(({ city, lat, lon, date_label, happening }) => ({ city, lat, lon, date: date_label, happening })),
            current, updatedAt: now.stop_updated_at, sample: false,
          }
        : null,
      postcards: {
        sample: false,
        cards: cards.rows.map(({ id, city, happened_on, note, ...row }) => ({
          id, city, date: happened_on, note,
          ...(row.photo_path && { photo: { src: photoUrl(row.photo_path), width: row.photo_width, height: row.photo_height, alt: row.photo_alt } }),
        })),
      },
      faqs: answers.rows,
      dares: { sample: false, wall: wall.rows.map(({ body, became }) => ({ text: body, ...(became && { became }) })) },
      daresOpen: now?.dares_open === true,
      daresPreview: false,
    },
  };
}

const photoUrl = (path: string) =>
  `${process.env.SUPABASE_URL!.replace(/\/+$/, "")}/storage/v1/object/public/postcards/${path.split("/").map(encodeURIComponent).join("/")}`;

/** The last rows that arrived, so one failed read does not blank a section that was fine a minute ago. Each server keeps its own. */
const lastGood = new Map<string, { rows: unknown[]; at: number }>();
/** Past this, an empty section is more honest than an old one: something may have been taken down since. */
const KEEP = 60 * 60 * 1000;

async function read<Row>(path: string): Promise<{ rows: Row[]; fresh: boolean }> {
  const rows = await readRows<Row>(path);
  if (rows) {
    lastGood.set(path, { rows, at: Date.now() });
    return { rows, fresh: true };
  }
  const kept = lastGood.get(path);
  return { rows: kept && Date.now() - kept.at < KEEP ? (kept.rows as Row[]) : [], fresh: false };
}
