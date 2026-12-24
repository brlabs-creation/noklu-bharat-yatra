"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { Auto } from "@/components/auto/auto";
import { PreorderProgress } from "@/components/preorder/preorder-progress";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { preorderHref } from "@/content/campaign";
import { Container } from "./section";

type NavLink = { href: string; label: string };

type SiteHeaderProps = { links: readonly NavLink[]; /** Shows the pre-order bar under the links. */ preorders?: React.ComponentProps<typeof PreorderProgress> };

/** Sticky, not fixed, so it takes its own space and never sits on top of the page. */
export function SiteHeader({ links, preorders }: SiteHeaderProps) {
  const menu = useRef<HTMLDivElement>(null);

  return (
    <header className="sticky top-0 z-(--layer-nav) bg-mint">
      <Container className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 lg:h-18">
        <button type="button" popoverTarget="site-menu" aria-label="Open menu" className="-ml-2 grid size-11 place-items-center rounded-control lg:hidden">
          <Menu aria-hidden className="size-7" strokeWidth={2.5} />
        </button>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="-ml-3 flex">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  prefetch={link.href.startsWith("/#") ? undefined : false}
                  className="flex min-h-11 items-center whitespace-nowrap rounded-control px-3 font-semibold hover:bg-mint-shade active:bg-sky"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/" className="col-start-2 flex min-h-11 items-center rounded-control">
          <Image src="/assets/brand/noklu-logo.svg" alt="NoKlu home" width={112} height={40} loading="eager" unoptimized className="h-9 w-auto lg:h-10" />
        </Link>
        <CampaignButton href={preorderHref} variant="secondary" size="compact" className="justify-self-end">Pre-order</CampaignButton>
      </Container>
      {preorders && <PreorderProgress {...preorders} />}

      <div
        ref={menu}
        id="site-menu"
        popover="auto"
        className="inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-clip bg-cobalt px-gutter text-white open:flex open:flex-col"
      >
        <div className="grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center">
          <button
            type="button"
            popoverTarget="site-menu"
            popoverTargetAction="hide"
            aria-label="Close menu"
            className="-ml-2 grid size-11 place-items-center rounded-control"
          >
            <X aria-hidden className="size-7" strokeWidth={2.5} />
          </button>
          <Image src="/assets/brand/noklu-logo-cream.svg" alt="" width={112} height={40} unoptimized className="h-9 w-auto" />
        </div>
        <nav aria-label="Menu">
          <ul className="mt-6">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} prefetch={link.href.startsWith("/#") ? undefined : false} onClick={() => menu.current?.hidePopover()} className="block rounded-control py-2 font-display text-title">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Auto decorative sizes="(min-width: 640px) 24rem, 80vw" className="mx-auto mt-auto w-4/5 max-w-sm translate-y-[30%] pt-6" />
      </div>
    </header>
  );
}
