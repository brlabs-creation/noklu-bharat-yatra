import type { Metadata } from "next";
import { CartProvider } from "@/components/cart/cart";
import { DareBox } from "@/components/dares/dare-box";
import { DareWall } from "@/components/dares/dare-wall";
import { Faq } from "@/components/faq/faq";
import { GameStop } from "@/components/home/game-stop";
import { Hero } from "@/components/home/hero";
import { Jellies } from "@/components/home/jellies";
import { Journey } from "@/components/home/journey";
import { Paintwork } from "@/components/home/paintwork";
import { Postcards } from "@/components/journal/postcards";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { RouteMap } from "@/components/route/route-map";
import { game } from "@/content/game";
import { getSiteData } from "@/lib/server/site-data";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = { alternates: siteUrl ? { canonical: "/" } : undefined };

const links = [
  { href: "/#journey", label: "Journey" },
  { href: "/#jellies", label: "Products" },
  { href: game.href, label: "Play game" },
  { href: "/#dare-wall", label: "Dare Wall" },
  { href: "/#faq", label: "FAQs" },
];

export default async function Home() {
  const { preorders, route, postcards, faqs, dares, daresOpen, daresPreview } = await getSiteData();
  return (
    <>
      <SiteHeader links={links} preorders={preorders ?? { count: null, milestones: [] }} />
      <main id="main">
        <Hero />
        {route ? <RouteMap {...route} /> : <Journey />}
        <Paintwork />
        <GameStop />
        <CartProvider>
          <Jellies />
        </CartProvider>
        <DareBox open={daresOpen} preview={daresPreview} />
        <DareWall dares={dares.wall} sample={dares.sample} open={daresOpen} />
        <Postcards {...postcards} />
        <Faq faqs={faqs} />
      </main>
      <SiteFooter line={dares.sample ? undefined : (dares.wall.find((dare) => dare.became) ?? dares.wall[0])?.text} />
    </>
  );
}
