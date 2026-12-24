"use client";

import type { BrowserEvent, EventProps } from "@auto-chaos/shared/analytics";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { track } from "@game/lib/track";

/** Counts that a page was opened. */
export function TrackView<N extends BrowserEvent>({ name, props }: { name: N; props: EventProps<N> }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track(name, props);
  }, [name, props]);
  return null;
}

/** A link into the game that counts the click. */
export function PlayLink({ entry, href = "/game/play", className, children }: { entry: string; href?: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={className} onClick={() => track("play_cta_clicked", { entry_point: entry })}>
      {children}
    </Link>
  );
}
