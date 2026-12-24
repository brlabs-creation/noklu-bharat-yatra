"use client";

import { Play } from "lucide-react";
import { useRef, useState } from "react";

const files = "/game/assets/images/loop";

/** Six seconds of a real run. It plays once when pressed, and nothing downloads before that. */
export function GameClip() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  return (
    <button
      type="button"
      aria-label="Watch six seconds of the game"
      onClick={() => {
        video.current!.currentTime = 0;
        video.current!.play().then(() => setPlaying(true), () => setPlaying(false));
      }}
      className="group relative block w-full overflow-clip rounded-cell"
    >
      <video ref={video} poster={`${files}.webp`} width={960} height={540} muted playsInline preload="none" onEnded={() => setPlaying(false)} className="block aspect-video h-auto w-full object-cover">
        <source src={`${files}.webm`} type="video/webm" />
        <source src={`${files}.mp4`} type="video/mp4" />
      </video>
      {!playing && (
        <span aria-hidden className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink text-white transition-transform duration-150 ease-road group-hover:scale-105 group-active:scale-90 sm:size-24">
          <Play className="ml-1 size-9" fill="currentColor" />
        </span>
      )}
    </button>
  );
}
