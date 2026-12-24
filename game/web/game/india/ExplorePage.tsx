"use client";

import Link from "next/link";
import { Explorer } from "./Explorer";

export function ExplorePage({ start }: { start?: string | undefined }) {
  return (
    <Explorer
      start={start}
      source="explore"
      action={(place) => (
        <Link href={`/game/play?place=${place.id}`} className="btn btn-main w-full shrink-0 short:min-h-11">
          Play here
        </Link>
      )}
    />
  );
}
