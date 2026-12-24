"use client";

import { useId, useRef, useState } from "react";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { drawStoryCard } from "./story-card";

/** Take the plate with you: as a picture for a story, or as a WhatsApp message. */
export function Share({ text, picked = false }: { text: string; picked?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const save = useRef<HTMLButtonElement>(null);
  const title = useId();
  const [card, setCard] = useState<string>();
  const message = `${picked ? "The NoKlu auto crew picked my dare" : "My dare for the NoKlu auto crew"}: ${text}`;
  const [status, setStatus] = useState<"idle" | "drawing" | "failed">("idle");

  async function draw() {
    setStatus("drawing");
    try {
      setCard(await drawStoryCard(text, picked));
      setStatus("idle");
      dialog.current?.showModal();
    } catch {
      setStatus("failed");
    }
  }

  function download() {
    if (!card) return;
    const link = document.createElement("a");
    link.href = card;
    link.download = "noklu-dare.png";
    link.click();
  }

  return (
    <>
      <div className="mt-6 flex flex-wrap gap-3">
        <CampaignButton ref={save} onClick={draw} busy={status === "drawing"}>{status === "drawing" ? "Drawing it" : "Save as picture"}</CampaignButton>
        <CampaignButton
          variant="secondary"
          href={whatsApp(message)}
          target="_blank"
          rel="noopener"
          // The site's address is only known in the browser, so it goes in when the link is pressed.
          onClick={(event: React.MouseEvent<HTMLAnchorElement>) => event.currentTarget.setAttribute("href", whatsApp(`${message}\n${location.origin}/#dares`))}
        >
          WhatsApp it
        </CampaignButton>
      </div>
      <p role="alert" className="mt-3 font-bold text-rani-deep empty:hidden">
        {status === "failed" && "The picture did not load. Check your connection and press the button again."}
      </p>

      <dialog
        ref={dialog}
        aria-labelledby={title}
        // The button was off while the picture was drawn, so the browser no longer knows to go back to it.
        onClose={() => save.current?.focus()}
        className="m-auto max-h-[94dvh] w-[min(26rem,calc(100vw-1.5rem))] rounded-cell bg-white p-5 text-center text-ink backdrop:bg-ink/80"
      >
        <h3 id={title} className="text-heading font-bold">Your picture</h3>
        <p className="mt-1">Press and hold it to save, or use the button.</p>
        {card && (
          // eslint-disable-next-line @next/next/no-img-element -- made in the browser, nothing to optimise
          <img src={card} width={1080} height={1920} alt={`The back of the NoKlu auto with a plate that reads: ${text}`} className="mx-auto mt-4 h-auto max-h-[60dvh] w-auto max-w-full rounded-control" />
        )}
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <CampaignButton onClick={download}>Download</CampaignButton>
          <CampaignButton variant="secondary" className="border-2 border-ink" onClick={() => dialog.current?.close()}>Close</CampaignButton>
        </div>
      </dialog>
    </>
  );
}

const whatsApp = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`;
