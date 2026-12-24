"use client";

import { Maximize2, Play, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { CampaignButton } from "@/components/primitives/campaign-button";
import { game } from "@/content/game";

const files = "/game/assets/images/loop";

/**
 * The game, played right here in the page. A real run plays once as you arrive, and nothing of the game itself loads
 * before somebody presses play. Phones open it on its own page, because it needs the whole screen, held sideways.
 */
export function GameStage() {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);
  const inView = useInView(box, { amount: 0.6 });
  const reduced = useReducedMotion();
  const router = useRouter();

  useEffect(() => {
    if (playing || reduced || !video.current) return;
    if (inView) void video.current.play().catch(() => {});
    else video.current.pause();
  }, [inView, playing, reduced]);

  const play = () => {
    if (matchMedia("(width < 64rem), (pointer: coarse)").matches) return router.push(game.play);
    setPlaying(true);
  };

  return (
    <div>
      <div ref={box} className="relative overflow-clip rounded-cell bg-ink">
        {playing ? (
          <iframe
            ref={frame}
            src={game.play}
            title={game.name}
            allow="fullscreen; autoplay; clipboard-write"
            onLoad={() => frame.current?.focus()}
            className="block aspect-video max-h-[calc(100svh-var(--header-height)-7rem)] min-h-[30rem] w-full"
          />
        ) : (
          <button ref={start} type="button" onClick={play} aria-label="Play the game here" className="group block w-full">
            <video ref={video} poster={`${files}.webp`} width={960} height={540} muted playsInline preload="none" className="block aspect-video h-auto max-h-[calc(100svh-var(--header-height)-7rem)] w-full object-cover">
              <source src={`${files}.webm`} type="video/webm" />
              <source src={`${files}.mp4`} type="video/mp4" />
            </video>
            <span aria-hidden className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 whitespace-nowrap rounded-full bg-ink py-4 pl-6 pr-8 font-display text-heading leading-none text-white transition-transform duration-150 ease-road group-hover:scale-105 group-active:scale-90 sm:text-title">
              <Play className="size-8 sm:size-12" fill="currentColor" /> Play
            </span>
          </button>
        )}
      </div>
      {playing && (
        <div className="mt-4 flex flex-wrap gap-3">
          <CampaignButton variant="signal" onClick={() => void frame.current?.requestFullscreen().then(() => frame.current?.focus())}><Maximize2 aria-hidden className="size-5" /> Full screen</CampaignButton>
          <CampaignButton variant="secondary" onClick={() => { setPlaying(false); requestAnimationFrame(() => start.current?.focus()); }}><X aria-hidden className="size-5" /> Close the game</CampaignButton>
        </div>
      )}
    </div>
  );
}
