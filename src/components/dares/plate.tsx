"use client";

import { motion, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { graphemes, langOf } from "./dare-rules";

/** A sign painter's brushes, big to small, as a share of the room between the plate's margins. The line gets the biggest one that fits. */
export const brushes = [28, 23, 19, 16, 14, 12.4, 11, 9.8, 8.6, 7.6, 6.6, 5.4, 4.4];

/** One chain in a 20 by 60 box. The story card draws the same path. */
export const chain = "M10 2a6 6 0 0 1 6 6v8a6 6 0 0 1-12 0V8a6 6 0 0 1 6-6zM10 17v26M10 38a6 6 0 0 1 6 6v8a6 6 0 0 1-12 0v-8a6 6 0 0 1 6-6z";

type PlateProps = {
  text: string;
  /** Degrees from hanging straight, moved by whoever owns the plate. */
  swing: MotionValue<number>;
  /** The line is being typed, so its last letter lands. */
  painting?: boolean;
  /** The crew said yes, and the plate gets a coat of paint. */
  picked?: boolean;
  /** Something else on the page already says what is on the plate. */
  decorative?: boolean;
};

/** A tin plate on two chains. It hangs from its top edge, wherever you put it. */
export function Plate({ text, swing, painting, picked, decorative }: PlateProps) {
  const line = useRef<HTMLParagraphElement>(null);
  const sway = useTransform(swing, (degrees) => degrees * 0.1);

  useLayoutEffect(() => {
    if (line.current) fit(line.current);
  }, [text]);

  useEffect(() => {
    const refit = () => line.current && fit(line.current);
    document.fonts.addEventListener("loadingdone", refit);
    return () => document.fonts.removeEventListener("loadingdone", refit);
  }, []);

  return (
    <motion.div className="dare-hang" style={{ rotateX: swing, rotateZ: sway, transformPerspective: 800 }}>
      <Chain className="left-[13%]" />
      <Chain className="right-[13%]" />
      <div className={cn("dare-plate dare-bolts", picked ? "bg-pulp text-pulp-deep" : "bg-white text-cobalt")} aria-hidden={decorative || undefined}>
        <p ref={line} lang={langOf(text)} className={cn("dare-line font-display", !painting && "text-balance")}>
          {painting ? <Painted text={text} /> : text}
        </p>
      </div>
    </motion.div>
  );
}

function Chain({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 60" className={cn("dare-chain", className)}>
      <path d={chain} />
    </svg>
  );
}

/** The last letter lands on its own. The rest of its word holds on to it, so it cannot drop to the next line alone. */
function Painted({ text }: { text: string }) {
  const start = text.lastIndexOf(" ") + 1;
  const word = graphemes(text.slice(start));
  // A word this long may have to break, and an inline-block would not let it.
  if (!word.length || word.length > 14) return text;
  return (
    <>
      {text.slice(0, start)}
      <span className="whitespace-nowrap">
        {word.slice(0, -1).join("")}
        <span key={text} className="dare-letter">{word.at(-1)}</span>
      </span>
    </>
  );
}

/** Every size on the plate follows its width, so a fit holds at any screen size. */
function fit(line: HTMLElement) {
  const plate = line.parentElement!;
  const { paddingTop, paddingBottom } = getComputedStyle(plate);
  const room = plate.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
  // Whole words first. Only a word too long for the plate gets broken.
  for (const wrap of ["normal", "anywhere"]) {
    line.style.overflowWrap = wrap;
    for (const brush of brushes) {
      line.style.fontSize = `${brush}cqw`;
      if (line.offsetHeight <= room && line.scrollWidth <= line.clientWidth) return;
    }
  }
}
