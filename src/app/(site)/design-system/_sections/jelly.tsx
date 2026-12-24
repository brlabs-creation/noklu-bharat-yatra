import { Jelly } from "@/components/graphics/jelly/jelly";
import { Section } from "@/components/layout/section";
import { products } from "@/content/campaign";
import { SectionIntro } from "./section-intro";

export function JellySection() {
  return (
    <Section id="jelly">
      <SectionIntro title="Jelly">One wobble per flavour. Move your pointer over it and it follows.</SectionIntro>
      <ul className="grid gap-10 sm:grid-cols-3 md:gap-6">
        {products.map((product) => (
          <li key={product.id}>
            <Jelly flavour={product.id} className="mx-auto max-w-80" />
            <h3 className="mt-2 text-center text-heading font-bold">{product.name}</h3>
          </li>
        ))}
      </ul>
    </Section>
  );
}
