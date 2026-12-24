"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Environment } from "@auto-chaos/shared";
import { director } from "../director";
import { identity } from "../identity";
import { useOnline } from "../online/store";
import { useGame, type Tier } from "../store";
import { ControlPads } from "./ControlPads";
import { DevPanel } from "./DevPanel";
import { Hud } from "./Hud";
import { Lobby } from "./Lobby";
import { CrewMenu, type Entry } from "./CrewMenu";
import { Loading } from "./Loading";
import { Connecting, LostScreen, Reconnecting } from "./NetStatus";
import { Countdown, FaultScreen, PauseMenu, Results, RotatePrompt } from "./Overlays";
import { RoleSelect } from "./RoleSelect";
import { stayAwake } from "./screen";

const GameCanvas = dynamic(() => import("../scene/GameCanvas"), { ssr: false });

const UPRIGHT_PHONE = "(orientation: portrait) and (pointer: coarse) and (max-width: 700px)";
const useMedia = (query: string) =>
  useSyncExternalStore(
    (notify) => {
      const list = matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => matchMedia(query).matches,
    () => false,
  );

/** Phones get a tier of their own: a sharp picture of a lighter world. Whether a device is really slow is measured while playing. */
function firstTier(): Tier {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (matchMedia("(pointer: coarse)").matches) return memory <= 2 ? "low" : "medium";
  return navigator.hardwareConcurrency <= 4 || memory <= 4 ? "low" : "high";
}

/** The still picture behind the menus until the 3D scene is ready. */
function Backdrop({ covered }: { covered: boolean }) {
  return (
    <picture className={covered ? "invisible transition-[visibility] delay-500" : ""}>
      <source media="(orientation: portrait)" srcSet="/game/assets/images/hero-tall.webp" />
      <img src="/game/assets/images/hero-wide.webp" alt="" fetchPriority="low" className="absolute inset-0 size-full object-cover object-[30%_60%] portrait:object-[50%_0%]" />
    </picture>
  );
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("The 3D scene failed", error);
    director.fail("load_failed");
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function GameApp({ road, place, dev, environment, ...entry }: Entry & { road: string | null; place: string | null; dev: boolean; environment: Environment }) {
  const phase = useGame((s) => s.phase);
  const mode = useGame((s) => s.mode);
  const fault = useGame((s) => s.fault);
  const calm = useGame((s) => s.calm);
  const result = useGame((s) => s.result);
  const announcement = useGame((s) => s.announcement);
  const menuOpen = useGame((s) => s.menuOpen);
  const link = useOnline((s) => s.link);
  const room = useOnline((s) => s.room);
  const ready = useGame((s) => s.ready);
  const waiting = useGame((s) => s.waiting);
  const [scene, setScene] = useState(false);
  const [practice, setPractice] = useState(road !== null);
  const upright = useMedia(UPRIGHT_PHONE);
  const [stayUpright, setStayUpright] = useState(false);
  const inRun = phase === "countdown" || phase === "playing" || phase === "paused";
  const askToTurn = upright && !stayUpright && inRun;

  useEffect(() => {
    // Browsers without WebGL 2 at all. A blocked graphics chip is found when the scene starts.
    if (typeof WebGL2RenderingContext === "undefined") return director.fail("unsupported");
    useGame.setState({ environment, look: identity.look });
    director.boot({ road, place, calm: matchMedia("(prefers-reduced-motion: reduce)").matches, tier: firstTier(), touch: matchMedia("(pointer: coarse)").matches });
  }, [road, place, environment]);

  // The menu comes first. A laptop then builds the scene as soon as it has time.
  // A phone waits for the first touch, so only people who play pay for it with data and battery.
  useEffect(() => {
    const load = () => setScene(true);
    if (!matchMedia("(pointer: coarse)").matches) {
      const later = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 200));
      const id = later(load, { timeout: 1500 });
      return () => (window.cancelIdleCallback ?? window.clearTimeout)(id);
    }
    const signs = ["pointerdown", "keydown"] as const;
    signs.forEach((type) => window.addEventListener(type, load, { once: true }));
    return () => signs.forEach((type) => window.removeEventListener(type, load));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (director.key(e.code, e.type === "keydown", e.repeat)) e.preventDefault();
    };
    const away = () => {
      director.pad.releaseAll();
      if (document.hidden) director.pause();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", away);
      director.pause();
    };
  }, []);

  useEffect(() => (inRun ? stayAwake() : undefined), [inRun]);

  useEffect(() => {
    if (!askToTurn) return;
    director.stepAway();
    // Turning the phone, or choosing to stay upright, carries on: alone with a fresh countdown, online at once.
    return () => director.stepBack();
  }, [askToTurn]);

  return (
    <main className="game-root" data-calm={calm || undefined} data-scene={ready || undefined}>
      <Backdrop covered={ready} />
      {fault !== "unsupported" && (scene || link !== "off") && (
        <SceneBoundary>
          <GameCanvas />
        </SceneBoundary>
      )}
      {phase === "role_select" && !waiting && (link === "off" || link === "connecting") && (practice ? <RoleSelect dev={dev} onBack={() => setPractice(false)} /> : <CrewMenu {...entry} onPractice={() => setPractice(true)} />)}
      {phase === "role_select" && link === "connecting" && <Connecting />}
      {phase === "role_select" && (link === "online" || link === "reconnecting") && room && <Lobby room={room} />}
      {inRun && !askToTurn && <Hud />}
      {inRun && !askToTurn && phase !== "paused" && <ControlPads mode={mode} />}
      {phase === "countdown" && !askToTurn && <Countdown />}
      {(phase === "paused" || (menuOpen && inRun)) && !askToTurn && <PauseMenu />}
      {phase === "results" && result && <Results result={result} />}
      {askToTurn && <RotatePrompt onStay={() => setStayUpright(true)} />}
      {(phase === "boot" || waiting || (inRun && !ready)) && !fault && <Loading />}
      {link === "reconnecting" && <Reconnecting />}
      {link === "lost" && <LostScreen />}
      {dev && <DevPanel />}
      {fault && <FaultScreen fault={fault} />}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </main>
  );
}
