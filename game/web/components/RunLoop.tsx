"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const IMAGES = "/game/assets/images/";

/** Six silent seconds of a real run. Loads after the page, and never for people who ask for less motion or less data. */
export function RunLoop({ className = "" }: { className?: string }) {
  const [on, setOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saver || matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(prefers-reduced-data: reduce)").matches) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setOn(true);
      else video.current?.pause();
      if (entry?.isIntersecting && !video.current?.dataset.stopped) void video.current?.play().catch(() => {});
    });
    const start = () => box.current && watch.observe(box.current);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      watch.disconnect();
      window.removeEventListener("load", start);
    };
  }, []);
  const toggle = () => {
    const v = video.current!;
    if (v.paused) {
      delete v.dataset.stopped;
      void v.play();
    } else {
      v.dataset.stopped = "1";
      v.pause();
    }
  };
  return (
    <div ref={box} className={`relative aspect-video overflow-hidden rounded-[22px] border-5 border-ink bg-[#8fd8f7] shadow-[0_8px_0_#120829] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${IMAGES}loop.webp`} alt="The pink auto on the road, seen from behind, with the jelly wobbling on its roof" width={960} height={540} loading="lazy" className="absolute inset-0 size-full object-cover" />
      {on && (
        <>
          <video ref={video} muted loop playsInline autoPlay aria-hidden="true" className="absolute inset-0 size-full object-cover" onPlay={() => setPaused(false)} onPause={() => setPaused(true)}>
            <source src={`${IMAGES}loop.webm`} type="video/webm" />
            <source src={`${IMAGES}loop.mp4`} type="video/mp4" />
          </video>
          <button type="button" aria-label={paused ? "Play the clip" : "Pause the clip"} className="chip absolute right-2 bottom-2 grid size-11 cursor-pointer place-content-center p-0!" onClick={toggle}>
            {paused ? <Play aria-hidden="true" className="size-5" /> : <Pause aria-hidden="true" className="size-5" />}
          </button>
        </>
      )}
    </div>
  );
}
