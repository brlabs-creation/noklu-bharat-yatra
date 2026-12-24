import { ChevronDown } from "lucide-react";
import Image from "next/image";
import { Container } from "@/components/layout/section";
import { SampleTag } from "@/components/primitives/sample-tag";
import type { Postcard } from "@/content/campaign";
import { cn } from "@/lib/cn";

const firstFew = 5;

type PostcardsProps = { cards: readonly Postcard[]; /** Says so once, above the cards. */ sample?: boolean };

/** Updates from the road, newest first, laid out on a blue table in two uneven columns. */
export function Postcards({ cards, sample }: PostcardsProps) {
  const sorted = [...cards].sort((a, b) => b.date.localeCompare(a.date));
  const older = sorted.slice(firstFew);

  return (
    <section id="postcards" aria-labelledby="postcards-title" className="overflow-x-clip bg-cobalt py-band text-white">
      <Container>
        <div className="postcards">
          <div>
            <h2 id="postcards-title" className="font-display text-poster">Postcards from the road</h2>
            {sorted.length > 0 && <p className="mt-5 max-w-copy text-lead">Written by the crew, somewhere between two cities.</p>}
            {sample && sorted.length > 0 && <SampleTag className="mt-4">Sample postcards</SampleTag>}
          </div>
          {sorted.length === 0 && <Blank />}
          {lay(sorted.slice(0, firstFew), 24).map((laid) => <Card key={laid.card.id} {...laid} />)}
        </div>

        {older.length > 0 && (
          <details className="group mt-10 lg:mt-14">
            <summary className="mx-auto flex min-h-13 w-fit cursor-pointer list-none items-center gap-2 rounded-control bg-mint px-6 text-lead font-bold text-ink hover:bg-white [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Show older postcards</span>
              <span className="hidden group-open:inline">Hide older postcards</span>
              <ChevronDown aria-hidden className="size-6 group-open:rotate-180" strokeWidth={3} />
            </summary>
            <div className="postcards mt-10 lg:mt-14">
              {lay(older).map((laid) => <Card key={laid.card.id} {...laid} />)}
            </div>
          </details>
        )}
      </Container>
    </section>
  );
}

type Laid = { card: Postcard; side: "left" | "right"; ground: "bg-sky" | "bg-mint" };

/** Very tall or very wide photos are trimmed, so one phone picture cannot fill the whole table. */
const shapeOf = ({ width, height }: { width: number; height: number }) => Math.min(Math.max(width / height, 0.8), 1.6);

/** On laptops each card goes to the shorter column. The heights are rough, in rem: only the choice of side depends on them. */
function lay(cards: Postcard[], titleHeight = 0): Laid[] {
  const ends = { left: titleHeight, right: 0 };
  let backs = 0;
  return cards.map((card) => {
    const side = ends.left < ends.right ? "left" : "right";
    const words = card.note.length / 20;
    const width = side === "left" ? 35 : 42;
    ends[side] += card.photo ? Math.min(width / shapeOf(card.photo), 32) + 10 + words : Math.max(21, 10 + words * 1.4);
    return { card, side, ground: !card.photo && backs++ % 2 ? "bg-sky" : "bg-mint" };
  });
}

function Card({ card, side, ground }: Laid) {
  const { city, date, note, photo } = card;
  // The longest word has to fit on a line, and the whole name in about three.
  const letters = Math.max(city.length / 3, ...city.split(/\s+/).map((word) => word.length));
  const heading = <h3 className="postcard-city font-display" style={{ "--letters": letters } as React.CSSProperties}>{city}</h3>;

  if (photo) {
    const shape = shapeOf(photo);
    return (
      <article data-side={side} className="postcard bg-white p-3 text-ink sm:p-4" style={{ maxWidth: `${32 * shape}rem` }}>
        <Image
          src={photo.src}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          sizes="(min-width: 1024px) 50vw, 92vw"
          className="w-full object-cover"
          style={{ aspectRatio: shape }}
        />
        <div className="postcard-words postcard-caption mx-1 mb-2 mt-4 sm:mx-2">
          <Postmark date={date} />
          {heading}
          <p className="mt-2 max-w-[38rem] text-lead">{note}</p>
        </div>
      </article>
    );
  }

  const long = note.length > 110;
  return (
    <article data-side={side} className={cn("postcard postcard-back text-ink", long && "postcard-long", ground)}>
      <Address><Postmark date={date} /></Address>
      <div className="postcard-words postcard-message">
        {heading}
        <p className={long ? "text-lead font-medium" : cn("font-bold", note.length > 50 ? "postcard-say" : "postcard-shout")}>{note}</p>
      </div>
    </article>
  );
}

/** What the table looks like before the auto has left. */
function Blank() {
  return (
    <div data-side="right" className="postcard postcard-back bg-mint text-ink">
      <Address />
      <div className="postcard-words postcard-message">
        <p className="font-display text-title text-balance">Nothing posted yet</p>
        <p className="text-lead">The first one comes after the auto leaves Jammu on 2 January. Expect a city, a note and whatever just happened.</p>
      </div>
    </div>
  );
}

/** The right half of a postcard: a stamp of the real auto, and lines nobody filled in. */
function Address({ children }: { children?: React.ReactNode }) {
  return (
    <div className="postcard-address">
      <div className="perforated postcard-stamp bg-white p-2">
        <div className="grid aspect-[4/5] place-items-center overflow-clip bg-pulp">
          <Image src="/assets/auto/real-auto-rear.webp" alt="" width={1256} height={1500} sizes="96px" className="h-auto w-4/5" />
        </div>
      </div>
      {children}
      <div aria-hidden className="postcard-lines"><span /><span /><span /></div>
    </div>
  );
}

/** Calendar days have no time zone, so both ends of this stay in UTC. */
const part = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

function Postmark({ date }: { date: string }) {
  return (
    <time dateTime={date} className="postmark">
      <span className="font-display text-[2rem] leading-none">{part(date, { day: "numeric" })}</span>{" "}
      <span className="text-small font-bold leading-none">{part(date, { month: "short", year: "numeric" })}</span>
    </time>
  );
}
