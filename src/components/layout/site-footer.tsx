import Image from "next/image";
import Link from "next/link";
import { graphemes, langOf } from "@/components/dares/dare-rules";
import { campaign, instagram, legalLinks } from "@/content/campaign";
import { cn } from "@/lib/cn";
import { Container } from "./section";

const links = [
  { href: "/#journey", label: "Journey" },
  { href: "/#jellies", label: "Products" },
  { href: "/game", label: "Play the game" },
  { href: "/#dare-wall", label: "Dare Wall" },
  { href: "/#faq", label: "FAQs" },
];

const linkLook = "inline-flex min-h-11 min-w-11 items-center rounded-control font-semibold underline decoration-2 underline-offset-4 hover:decoration-4";

/** `line` is the newest approved dare. Without one, the footer carries the end of the headline. */
export function SiteFooter({ line }: { line?: string }) {
  const painted = line?.trim() || campaign.headline[2];
  const legal = legalLinks.filter((link): link is { label: string; href: string } => link.href !== null);
  return (
    <footer className="mt-auto bg-mint text-ink">
      <Container className="pb-10 pt-band">
        <p lang={langOf(painted) ?? "hi-Latn"} className="font-display text-cobalt">
          <Painted text={painted} lengths={[12, 24]} largest={260} className="sm:hidden" />
          <Painted text={painted} lengths={[22, 46]} largest={210} className="hidden sm:block" />
        </p>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-x-12 gap-y-6 lg:mt-20">
          <Image src="/assets/brand/noklu-logo.svg" alt="NoKlu" width={140} height={50} unoptimized />
          <nav aria-label="Footer">
            <ul className="grid grid-cols-[repeat(3,auto)] gap-x-7 sm:flex sm:flex-wrap">
              {[...links, { href: instagram, label: "Instagram" }, ...legal].map(({ href, label }) => (
                <li key={label}><Link href={href} prefetch={href === "/game" ? false : undefined} className={linkLook}>{label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
      </Container>
    </footer>
  );
}

/** Modak's letter widths, near enough. `textLength` takes up the slack, so a line can never spill. */
function widthOf(text: string) {
  return graphemes(text).reduce((sum, letter) => {
    if (/[\s.,!'’:;ijlI|]/.test(letter)) return sum + 0.28;
    if (/[mwMW]/.test(letter)) return sum + 0.8;
    if (/[rtf-]/.test(letter)) return sum + 0.45;
    return sum + (/\p{Script=Devanagari}/u.test(letter) ? 0.76 : /[A-Z]/.test(letter) ? 0.62 : 0.55);
  }, 0);
}

/** A word too long for one line is cut, or a phone would have to shrink it past reading. */
function pieces(word: string) {
  const letters = graphemes(word);
  return Array.from({ length: Math.ceil(letters.length / 28) }, (_, i) => letters.slice(i * 28, (i + 1) * 28).join(""));
}

/** The split into `count` lines whose longest line is shortest. */
function split(words: string[], count: number): string[] {
  if (count <= 1 || words.length <= 1) return [words.join(" ")];
  let best: string[] = [];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), ...split(words.slice(i), count - 1)];
    const width = Math.max(...lines.map(widthOf));
    if (width < bestWidth) [best, bestWidth] = [lines, width];
  }
  return best;
}

type PaintedProps = {
  text: string;
  /** Up to how many letters one line holds, then two. Anything longer takes three. */
  lengths: [number, number];
  /** Biggest lettering, in thousandths of the width. */
  largest: number;
  className?: string;
};

/** Sign lettering: every line is painted to the full width, so short lines come out taller. */
function Painted({ text, lengths, largest, className }: PaintedProps) {
  const length = graphemes(text).length;
  const lines = split(text.split(/\s+/).flatMap(pieces), length <= lengths[0] ? 1 : length <= lengths[1] ? 2 : 3);
  const hindi = langOf(text) === "hi";
  const rows: { line: string; size: number; baseline: number; bottom: number; fits: boolean }[] = [];
  for (const line of lines) {
    const natural = 1000 / widthOf(line);
    const size = Math.min(natural, largest);
    const baseline = (rows.at(-1)?.bottom ?? 0) + size * (hindi ? 0.95 : 0.68);
    rows.push({ line, size, baseline, bottom: baseline + size * (hindi ? 0.3 : 0.2), fits: natural <= largest });
  }
  return (
    <svg viewBox={`0 0 1000 ${Math.ceil(rows.at(-1)!.bottom)}`} className={cn("w-full overflow-visible fill-current", className)}>
      {rows.map(({ line, size, baseline, fits }, i) => (
        <text key={i} y={baseline} fontSize={size} textLength={fits ? 1000 : undefined} lengthAdjust="spacingAndGlyphs">{line}{" "}</text>
      ))}
    </svg>
  );
}
