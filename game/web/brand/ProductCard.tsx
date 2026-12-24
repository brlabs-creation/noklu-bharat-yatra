"use client";

import { track } from "@game/lib/track";
import { BRAND, DEV, type BrandCta } from "./brand";
import { BrandMark } from "./BrandMark";
import { useSeen } from "./useSeen";

const LINKS: Record<BrandCta, string | null> = { discover: BRAND.siteUrl, flavours: BRAND.flavoursUrl };

/**
 * A quiet card for after a run. Players see it only when there is a real, approved product.
 * While developing, a labelled empty frame shows where the photo will go.
 */
export function ProductCard({ className = "" }: { className?: string }) {
  const product = BRAND.products[0];
  const ref = useSeen<HTMLElement>(() => product && track("product_viewed", { product: product.id }));
  if (!BRAND.places.results || (!product && !DEV)) return null;
  const links = (["discover", "flavours"] as const).filter((cta) => LINKS[cta]);
  return (
    <section ref={ref} aria-label={`About ${BRAND.name}`} className={`flex items-center gap-4 rounded-2xl bg-white p-3 text-left ${className}`}>
      {product ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={product.image} alt={product.name} width={96} height={96} loading="lazy" className="size-24 shrink-0 object-contain" />
      ) : (
        <span className="grid size-24 shrink-0 place-content-center rounded-xl border-3 border-dashed border-ink/35 p-1 text-center text-xs leading-tight font-semibold">{BRAND.copy.placeholder}</span>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-lg leading-tight font-bold text-balance">{BRAND.copy.productTitle}</h2>
        {product && <p className="mt-1 text-sm leading-snug text-ink-soft">{product.line}</p>}
        {links.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-2">
            {links.map((cta) => (
              <a key={cta} href={LINKS[cta]!} target="_blank" rel="noopener" className="btn px-3! text-base!" onClick={() => track("brand_cta_clicked", { cta })}>
                {BRAND.copy.cta[cta]}
              </a>
            ))}
          </p>
        )}
      </div>
      {!product && <BrandMark place="results" size={44} />}
    </section>
  );
}
