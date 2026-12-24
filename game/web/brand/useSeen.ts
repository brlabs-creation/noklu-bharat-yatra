"use client";

import { useEffect, useRef } from "react";

/** Runs once when at least half of the element has been on the screen. */
export function useSeen<T extends Element>(onSeen: () => void) {
  const ref = useRef<T>(null);
  const done = useRef(false);
  const run = useRef(onSeen);
  useEffect(() => {
    run.current = onSeen;
    const el = ref.current;
    if (!el || done.current) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        done.current = true;
        watch.disconnect();
        run.current();
      },
      { threshold: 0.5 },
    );
    watch.observe(el);
    return () => watch.disconnect();
  });
  return ref;
}
