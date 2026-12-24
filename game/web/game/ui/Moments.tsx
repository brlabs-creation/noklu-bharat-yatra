"use client";

import { moments } from "../scene/moments";

/** Where the points and short words over the road live. Screen readers hear the same news from the live region. */
const attach = (el: HTMLElement | null) => moments.attach(el);
export function MomentLayer() {
  return <div ref={attach} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />;
}
