import { CartProvider } from "@/components/cart/cart";
import { DareBox, type DareStep } from "@/components/dares/dare-box";
import { DareWall } from "@/components/dares/dare-wall";
import { Hero } from "@/components/home/hero";
import { Journey } from "@/components/home/journey";
import { ProductCard } from "@/components/home/product-card";
import { Faq } from "@/components/faq/faq";
import { Postcards } from "@/components/journal/postcards";
import { SiteHeader } from "@/components/layout/site-header";
import { SampleTag } from "@/components/primitives/sample-tag";
import { RouteMap } from "@/components/route/route-map";
import { box, dares, faqs, postcards, preorders, products, route } from "@/content/campaign";
import { LiveProgress, LiveRoute } from "./live";

const counts: Record<string, number> = { start: 0, partway: 640, hit: 1000, done: 5120 };
const cities: Record<string, number> = { waiting: -1, start: 0, partway: 3, end: route.stops.length - 1 };

/** One part in one state, exactly as the site draws it. */
export function Stage({ part, state }: { part: string; state: string }) {
  if (state === "live") return part === "progress" ? <LiveProgress start={preorders} /> : <LiveRoute route={route} />;
  if (part === "progress") {
    return (
      <>
        <SiteHeader links={[]} preorders={state === "soon" ? { count: null, milestones: [] } : { ...preorders, count: counts[state], celebrate: state === "hit" ? 1000 : undefined }} />
        <main id="main"><Hero /></main>
      </>
    );
  }
  if (part === "route" && state === "soon") return <main id="main"><Journey /></main>;
  if (part === "route") return <main id="main"><RouteMap {...route} current={cities[state]} /></main>;
  if (part === "cards") {
    return (
      <CartProvider initial={state === "added" ? 1 : 0}>
        <main id="main" className="bg-mint pt-6">
          {state !== "soon" && <SampleTag className="mx-gutter mb-14">Sample price and pack size</SampleTag>}
          {state === "soon" && <div className="h-18" />}
          {products.map((product, i) => (
            <ProductCard key={product.id} product={product} centred={i % 2 === 1} defaultOpen={state === "opened"} soldOut={state === "sold-out"} box={state === "soon" ? null : box} />
          ))}
        </main>
      </CartProvider>
    );
  }
  if (part === "more") {
    return (
      <main id="main">
        {state === "faq" ? <Faq faqs={faqs} /> : <Postcards cards={state === "postcards" ? postcards.cards : []} sample />}
      </main>
    );
  }
  return (
    <main id="main">
      {state === "wall" && <DareWall dares={dares.wall} sample open />}
      {state === "empty" && <DareWall dares={[]} open />}
      {state === "closed" && <DareBox open={false} />}
      {!["wall", "empty", "closed"].includes(state) && <DareBox open preview initial={state as DareStep} text={dares.wall[3].text} />}
    </main>
  );
}
