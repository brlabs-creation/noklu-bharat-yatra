"use client";

import { Check, Download, Link as LinkIcon, Share2, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@game/brand/brand";
import { rememberChallenge } from "@game/lib/mine";
import { track } from "@game/lib/track";

type ResultType = "first" | "won" | "lost" | "tied";

/** The finished card with its link. The picture is drawn by the server from the stored score. */
export function SharePanel({ id, crewName, type }: { id: string; crewName: string; type: ResultType }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLElement>(null);
  // On a small screen the panel can open below the edge. Bring its buttons into view.
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);
  useEffect(() => rememberChallenge(id), [id]);
  const url = `${location.origin}/game/c/${id}`;
  const card = `/game/c/${id}/card`;
  const text = `${crewName} set a score in The Great Indian Auto Chaos. Can your crew beat it?${BRAND.approval.logo === "approved" ? ` ${BRAND.copy.share}` : ""}`;
  const shared = (share_method: "native" | "copy" | "download") => track("result_shared", { challenge_id: id, share_method, result_type: type });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setNote("Link copied");
      shared("copy");
    } catch {
      setNote("Copy the link above");
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    setBusy(true);
    try {
      let files: File[] = [];
      try {
        const picture = await (await fetch(card)).blob();
        const file = new File([picture], "auto-chaos-challenge.png", { type: "image/png" });
        if (picture.type === "image/png" && navigator.canShare?.({ files: [file] })) files = [file];
      } catch {}
      await navigator.share({ title: "The Great Indian Auto Chaos", text, url, ...(files.length ? { files } : {}) });
      shared("native");
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name !== "AbortError") await copy();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section ref={panel} aria-label="Your challenge" className="mt-3 grid gap-2.5 rounded-2xl bg-white p-3 short:mt-2 short:grid-cols-[42%_1fr] short:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card} width={1200} height={630} alt={`Challenge card for ${crewName} with the score and a QR code`} className="aspect-[1200/630] w-full rounded-xl bg-ink/10" />
      <div className="grid min-w-0 gap-2.5">
        <p className="truncate text-sm font-semibold text-ink-soft select-text">{url.replace(/^https?:\/\//, "")}</p>
        <button type="button" className="btn btn-main short:min-h-12 short:text-base" onClick={share} disabled={busy}>
          <Share2 aria-hidden="true" className="size-5" />
          Send challenge
        </button>
        <p role="status" className="sr-only">
          {note}
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" className="btn px-2! text-base!" onClick={copy}>
            {note === "Link copied" ? <Check aria-hidden="true" className="size-5" /> : <LinkIcon aria-hidden="true" className="size-5" />}
            {note || "Copy link"}
          </button>
          <a className="btn px-2! text-base!" href={`${card}?save`} download="auto-chaos-challenge.png" onClick={() => shared("download")}>
            <Download aria-hidden="true" className="size-5" />
            Save card
          </a>
          <a className="btn col-span-2 px-2! text-base!" href={`${card}?shape=story&save`} download="auto-chaos-story.png" onClick={() => shared("download")}>
            <Smartphone aria-hidden="true" className="size-5" />
            Save for Stories
          </a>
        </div>
      </div>
    </section>
  );
}
