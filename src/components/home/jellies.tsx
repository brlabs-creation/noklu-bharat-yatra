import { Container } from "@/components/layout/section";
import { SampleTag } from "@/components/primitives/sample-tag";
import { box, preorder, products } from "@/content/campaign";
import { showSamples } from "@/lib/preview";
import { ProductCard } from "./product-card";

/** Needs a CartProvider above it: the cards share one cart. The box and its price stay off the live site until they are confirmed. */
export function Jellies() {
  const boxed = !box.sample || showSamples;
  return (
    <section id="jellies" className="bg-mint">
      <Container className="grid gap-x-8 gap-y-5 pb-24 pt-band lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-end lg:pb-28">
        <h2 className="max-w-[11em] font-display text-title text-cobalt">Three jellies in the back seat</h2>
        <div className="max-w-copy">
          <p className="text-lead">
            {boxed && "They travel together, in one box. "}
            {!preorder.url && (boxed ? "The shop is not open yet, so fill a cart while you wait. " : "Pre-orders open soon. Until then: ")}
            {boxed || preorder.url ? "Press" : "press"} a pouch to see how it wobbles.
          </p>
          {boxed && box.sample && <SampleTag className="mt-3">Sample price and pack size</SampleTag>}
        </div>
      </Container>
      <ul>
        {products.map((product, i) => (
          <li key={product.id}><ProductCard product={product} centred={i % 2 === 1} box={boxed ? box : null} /></li>
        ))}
      </ul>
    </section>
  );
}
