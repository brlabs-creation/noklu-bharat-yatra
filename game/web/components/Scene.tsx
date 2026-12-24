import Link from "next/link";
import { BRAND, type BrandPlace } from "@game/brand/brand";
import { BrandMark } from "@game/brand/BrandMark";
import { Footer } from "./site";

const IMAGES = "/game/assets/images/";

/** A picture from the game that fills the screen. Wide for screens lying down, tall for upright ones. */
export function Backdrop({ art, alt = "", className = "", eager = false }: { art: "landing" | "landing-auto" | "rival" | "lost"; alt?: string; className?: string; eager?: boolean }) {
  const [name, layer] = art === "landing-auto" ? ["landing", "-auto"] : [art, ""];
  return (
    <picture>
      <source media="(orientation: portrait)" srcSet={`${IMAGES}${name}-tall${layer}.webp`} />
      <img src={`${IMAGES}${name}-wide${layer}.webp`} alt={alt} fetchPriority={eager ? "high" : "auto"} className={`absolute inset-0 size-full object-cover object-[100%_30%] portrait:object-[50%_45%] ${className}`} />
    </picture>
  );
}

/** A page that takes place in the game's world: one picture, one message, one thing to do. `below` starts under the first screen. */
export function Scene({ art, place, below, children }: { art: "landing" | "rival" | "lost"; place?: BrandPlace; below?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <main id="main">
        <div className="relative flex min-h-svh flex-col overflow-hidden bg-[#8fd8f7]">
          <Backdrop art={art} eager className={art === "rival" ? "short:object-[100%_100%]!" : ""} />
          {art === "landing" && <Backdrop art="landing-auto" />}
          <nav aria-label="Main" className="relative z-10 flex items-center justify-between gap-3 px-4 pt-3 short:pt-2">
            <Link href="/game" className="chip flex min-h-11 items-center px-4! text-lg">
              Auto Chaos
            </Link>
            {place && BRAND.places[place] && <BrandMark place={place} size={44} plain />}
          </nav>
          {children}
        </div>
        {below}
      </main>
      <Footer />
    </>
  );
}

/** A painted sign for a few words on top of the picture. */
export function Sign({ title, lead, children }: { title: React.ReactNode; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="relative flex flex-1 flex-col justify-between gap-6 px-5 pt-3 pb-8 landscape:max-w-[40%] landscape:justify-center landscape:gap-5 landscape:pl-[5vw] short:py-3">
      <div className="anim-rise rounded-[22px] border-5 border-ink bg-pink-deep px-6 py-5 text-white portrait:px-5 portrait:py-3.5 shadow-[0_8px_0_#120829] short:px-4 short:py-3">
        <h1 className="font-display text-[clamp(2rem,4.6vw,4rem)] leading-[0.95] font-extrabold text-balance short:text-3xl">{title}</h1>
        {lead && <p className="mt-2 text-lg leading-snug font-semibold text-pretty short:text-base">{lead}</p>}
      </div>
      {children}
    </div>
  );
}
