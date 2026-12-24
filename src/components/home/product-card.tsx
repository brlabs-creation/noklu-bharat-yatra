"use client";

import { Check, Minus, Plus } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useCart } from "@/components/cart/cart";
import { Container } from "@/components/layout/section";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { preorder, products, type box as confirmedBox, type Product, type ProductId } from "@/content/campaign";
import { cn } from "@/lib/cn";
import { PackPouch, type PouchHandle } from "./pack-pouch";

/** Ground and words are both colours off the pack. Buttons swap the two. */
const flavours: Record<ProductId, string> = {
  "pulp-fiction": "[--ground:var(--color-pulp)] [--words:var(--color-pulp-deep)]",
  "electric-currant": "[--ground:var(--color-currant)] [--words:var(--color-currant-deep)]",
  "cheeky-lychee": "[--ground:var(--color-lychee-soft)] [--words:var(--color-lychee)]",
};

const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
/** The display face has no rupee sign, so it is set in the body face at its heaviest. */
const Price = ({ amount }: { amount: number }) => (
  <span className="font-display text-title"><span className="font-body font-extrabold">₹</span>{amount.toLocaleString("en-IN")}</span>
);
const inCart = (boxes: number) => `${boxes} ${boxes === 1 ? "box" : "boxes"} in your cart`;

const solid = "bg-(--words)! text-(--ground)! hover:bg-ink! hover:text-white!";
const step = "grid size-13 cursor-pointer place-items-center rounded-control transition-[background-color,color,scale] duration-150 ease-road hover:bg-ink hover:text-white active:scale-90";

type ProductCardProps = { product: Product; /** Pouch in the middle instead of at the far edge. */ centred?: boolean; defaultOpen?: boolean; soldOut?: boolean; /** Null hides the price and the cart, until NoKlu confirms them. Passed in, so an unconfirmed price never reaches the browser. */ box: typeof confirmedBox | null };

/** One flavour, edge to edge. The pouch sticks its head out of the top of the band. */
export function ProductCard({ product, centred, defaultOpen = false, soldOut, box }: ProductCardProps) {
  const { boxes, setBoxes } = useCart();
  const [open, setOpen] = useState(defaultOpen);
  const [announcement, setAnnouncement] = useState("");
  const pouch = useRef<PouchHandle>(null);
  const action = useRef<HTMLButtonElement>(null);
  const info = useId();

  function changeBoxes(next: number) {
    if (!box) return;
    const swaps = !boxes || !next;
    // The button that was pressed is about to be replaced, so focus has to follow what replaces it.
    flushSync(() => setBoxes(next));
    if (swaps) action.current?.focus({ preventScroll: true });
    // Every card shows the same cart. Only the one that was pressed speaks.
    setAnnouncement(`${next > boxes ? "Added" : "Taken out"}. ${next ? `${inCart(next)}, ${rupees(next * box.price)}` : "Your cart is empty"}.`);
    if (next > boxes) pouch.current?.poke();
  }

  return (
    <article className={cn("overflow-x-clip bg-(--ground) text-(--words)", soldOut && "overflow-y-clip", flavours[product.id])}>
      <Container className={cn("pack gap-x-3 pb-9 lg:gap-x-10 lg:pb-12", centred && "pack-centred", soldOut && "pack-sold-out")}>
        <div className="self-end pt-8 [grid-area:name] lg:pt-14">
          {/* Sold out, the name steps back so the bad news is the biggest thing in the band. */}
          <h3 className={cn("font-display text-title", soldOut ? "lg:w-min" : "w-min min-[360px]:text-poster")}>{product.name}</h3>
          <p className="mt-4 text-lead font-bold">{product.flavour}</p>
          <p className="max-w-[22em] font-medium">{product.pitch}</p>
        </div>

        <div className={cn("relative w-full justify-self-end [grid-area:pouch]", soldOut ? "pack-tipped max-w-72 lg:max-w-120" : "max-w-60 lg:max-w-96", centred && "lg:justify-self-center")}>
          <PackPouch ref={pouch} product={product} open={open} controls={info} onPress={() => setOpen(!open)} />
        </div>

        <div className={cn("self-start [grid-area:buy]", soldOut ? "mt-8 sm:pb-12" : "mt-5")}>
          {soldOut ? (
            <>
              <p className="whitespace-nowrap font-display text-poster">Sold out</p>
              <p className="mt-2 font-medium">The last {(box?.name ?? "box").toLowerCase()} has gone.</p>
            </>
          ) : !box ? (
            !preorder.url && <p className="text-lead font-bold">Pre-orders open soon</p>
          ) : (
            // Stacked where the two would not fit on one line at every count: a wrap would move the stepper from under the finger.
            <p key={boxes} className={cn("flex items-baseline gap-x-3 whitespace-nowrap max-[24rem]:flex-col lg:flex-col", boxes > 0 && "pack-in")}>
              <Price amount={(boxes || 1) * box.price} />
              <span className="text-lead font-bold">
                {boxes > 0 && <Check aria-hidden strokeWidth={4} className="mr-1.5 inline size-5 align-[-0.15em]" />}
                {boxes ? inCart(boxes) : box.name}
              </span>
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
            {!soldOut && !box && preorder.url && <CampaignButton href={preorder.url} className={solid}>Pre-order</CampaignButton>}
            {!soldOut && box && (boxes ? (
              <div role="group" aria-label="Boxes in your cart" className="flex items-center rounded-control bg-(--words) text-lead font-bold text-(--ground)">
                <button type="button" onClick={() => changeBoxes(boxes - 1)} aria-label={boxes === 1 ? "Take the box out" : "One box fewer"} className={step}>
                  <Minus aria-hidden strokeWidth={3} />
                </button>
                <span className="min-w-8 text-center tabular-nums">{boxes}</span>
                <button ref={action} type="button" onClick={() => changeBoxes(boxes + 1)} aria-label="One more box" className={step}>
                  <Plus aria-hidden strokeWidth={3} />
                </button>
              </div>
            ) : (
              <CampaignButton ref={action} onClick={() => changeBoxes(1)} className={solid}>Pre-order</CampaignButton>
            ))}
            <button
              type="button"
              aria-expanded={open}
              aria-controls={info}
              onClick={() => {
                setOpen(!open);
                pouch.current?.poke();
              }}
              className="min-h-13 cursor-pointer rounded-control font-bold underline decoration-2 underline-offset-6 hover:decoration-4"
            >
              {open ? "Hide what’s inside" : "What’s inside"}<span className="sr-only"> {product.name}</span>
            </button>
          </div>

          {/* Always the same height: filling the cart changes all three cards, and the ones above must not push this one. */}
          {!soldOut && box && (
            <div className="mt-3 min-h-14 font-medium">
              {!preorder.url && <p>Checkout opens when the shop does.{boxes > 0 && <span className="block">Until then, a reload empties your cart.</span>}</p>}
              {preorder.url && boxes > 0 && <CampaignButton href={preorder.url} className={solid}>Check out</CampaignButton>}
            </div>
          )}
          <p role="status" className="sr-only">{announcement}</p>
        </div>

        <dl id={info} hidden={!open} className="pack-in mt-5 self-center [grid-area:info] lg:mt-14 *:grid *:grid-cols-[6.5rem_minmax(0,1fr)] *:gap-x-4 sm:max-lg:*:grid-cols-[10rem_minmax(0,1fr)] lg:max-xl:*:grid-cols-1 *:border-t-2 *:border-current *:py-3.5 [&_dt]:font-bold [&_dd]:font-medium [&_dd]:text-pretty">
          <div>
            <dt>Taste</dt>
            <dd>{product.flavour}.{box && ` ${others(product)} come in the same box.`}</dd>
          </div>
          <div>
            <dt>Ingredients</dt>
            <dd>{box?.ingredients ?? "The full list goes here once NoKlu sends the back of the pack."}</dd>
          </div>
          {box && <div>
            <dt>Pack size</dt>
            <dd>
              {box.packSize}
              <span aria-hidden className="mt-3 flex gap-1 sm:gap-1.5">
                {products.flatMap(({ id, photo }) => [1, 2].map((n) => (
                  <Image key={id + n} src={photo.src} alt="" width={photo.width} height={photo.height} sizes="32px" className="h-auto w-8 min-w-0" />
                )))}
              </span>
            </dd>
          </div>}
          <div>
            <dt>Printed on the pack</dt>
            <dd>{[product.kind, ...product.onPack].map((words) => `${words.replace(" ml", "\u00a0ml")}. `)}</dd>
          </div>
        </dl>
      </Container>
    </article>
  );
}

const others = (product: Product) => {
  const [first, second] = products.filter((p) => p.id !== product.id).map((p) => p.flavour);
  return `${first} and ${second.toLowerCase()}`;
};
