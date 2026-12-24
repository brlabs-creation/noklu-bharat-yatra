"use client";

import { ROLES } from "@auto-chaos/game-core";
import { useEffect, useState } from "react";
import { director } from "../director";
import { useGame } from "../store";

/** Developer harness, shown with /play?dev=1. It tests real seat checks by sending a forged input. */
export function DevPanel() {
  const [, refresh] = useState(0);
  const [reply, setReply] = useState("");
  const { seed, tier, mode, phase } = useGame();
  useEffect(() => {
    const id = setInterval(() => refresh((n) => n + 1), 500);
    return () => clearInterval(id);
  }, []);
  // The measuring scripts read this.
  useEffect(() => void Object.assign(window, { autoChaosPerf: director.perf }), []);
  const { fps, worstMs, workMs, calls, triangles, sharpness, even } = director.perf;
  const st = director.session?.state;
  const probe = () => setReply(ROLES.map((r) => `${r}: ${director.session?.send(r, r === "driver" ? { brake: false } : r === "navigator" ? { ping: false } : r === "jelly_master" ? { bounce: false } : { activate: false }) ?? "accepted"}`).join("\n"));
  return (
    <details className="pointer-events-none absolute top-20 right-3 max-w-64 rounded-lg bg-ink/85 p-2 font-mono text-xs leading-relaxed text-white">
      <summary className="pointer-events-auto cursor-pointer">Dev · {fps.toFixed(0)} fps</summary>
      <p>
        worst frame {worstMs.toFixed(0)} ms, work {workMs.toFixed(1)} ms · {tier}
        <br />
        sharpness {sharpness}{even ? ", even 30" : ""}{" "}
        <br />
        {calls} draws · {(triangles / 1000).toFixed(0)}k triangles
        <br />
        road {seed} · seat {mode} · {phase}
        <br />
        s {st?.s.toFixed(0)} · x {st?.x.toFixed(2)} · lean {st?.lean.toFixed(2)}
      </p>
      <button type="button" className="pointer-events-auto mt-1 rounded bg-white/20 px-2 py-1" onClick={probe}>
        Test seat ownership
      </button>
      <pre className="whitespace-pre-wrap">{reply}</pre>
    </details>
  );
}
