"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ROLES, placeById, type Role } from "@auto-chaos/game-core";
import type { Look } from "@auto-chaos/shared";
import { Suspense, lazy, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BackSide, Color, HalfFloatType, NeutralToneMapping, PCFShadowMap, SRGBColorSpace, TextureLoader, type Texture, WebGLRenderTarget, WebGLRenderer, type DirectionalLight, type Mesh, type PerspectiveCamera } from "three";
import { director } from "../director";
import { useOnline } from "../online/store";
import { useGame, type Tier } from "../store";
import { hasPacks, letGo, loadModels, loadPacks, type Pack } from "./assets";
import { Governor } from "./governor";
import { reflections } from "./surroundings";
import { HORIZONS, paletteOf, type Palette } from "./theme";
import { GameWorld } from "./world";
import { brandLogoUrl } from "@game/brand/brand";

const loadEffects = () => import("./Effects");
const Effects = lazy(loadEffects);

const SUN = [26, 38, 16] as const;

/** Sky dome, sun disc and far hills. It travels with the camera, so it never gets closer. */
/** The colours and shapes of the place this crew drives through. */
function useTheme() {
  const place = useGame((s) => s.place);
  const environment = useGame((s) => s.environment);
  return useMemo(() => {
    const { scenery } = placeById(place);
    return { place, scenery, colors: paletteOf(scenery.sky, environment), horizon: HORIZONS[scenery.horizon] };
  }, [place, environment]);
}

/** Everything a place needs besides the models of every road. */
const packsOf = (place: string): Pack[] => [...placeById(place).scenery.packs, "treats"];

let logo: Texture | null = null;
/** The brand's mark for the painted signs. Null where it may not appear: the sign then stays plain. */
function logoFor(place: "auto" | "pit_stops"): Texture | null {
  const src = brandLogoUrl(place);
  if (!src) return null;
  if (!logo) {
    logo = new TextureLoader().load(src);
    logo.colorSpace = SRGBColorSpace;
  }
  return logo;
}

function Sky({ colors, horizon }: { colors: Palette; horizon: (typeof HORIZONS)[keyof typeof HORIZONS] }) {
  const ref = useRef<Mesh>(null);
  const uniforms = useMemo(() => ({ uTop: { value: new Color(colors.top) }, uMid: { value: new Color(colors.mid) }, uHaze: { value: new Color(colors.haze) }, uFar: { value: new Color(horizon.far) }, uNear: { value: new Color(horizon.near) }, uHeight: { value: horizon.height }, uShape: { value: horizon.shape }, uClouds: { value: colors.clouds } }), [colors, horizon]);
  useFrame(({ camera }) => ref.current?.position.copy(camera.position));
  return (
    <mesh key={`${horizon.far}${colors.top}`} ref={ref} scale={400} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[1, 40, 24]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        depthTest={false}
        fog={false}
        uniforms={uniforms}
        vertexShader="varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
        fragmentShader={`varying vec3 vDir; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHaze; uniform vec3 uFar; uniform vec3 uNear; uniform vec2 uHeight; uniform float uShape; uniform float uClouds;
          float ridge(float a, float f, float p){ return 0.5 + 0.28*sin(a*f+p) + 0.16*sin(a*f*2.7+p*2.0) + 0.06*sin(a*f*6.1+p); }
          // Shapes at the end of the view: 0 round hills, 1 sharp peaks, 2 roofs of a city, 3 the sea.
          float rnd(float n){ return fract(sin(n * 91.7) * 4375.85); }
          float peaks(float a, float f, float p){ float x = a*f+p; float i = floor(x); float t = fract(x); float h = mix(rnd(i), rnd(i+1.0), t); return 0.35 + 0.5*h + 0.24*abs(fract(x*2.3)-0.5) + 0.08*abs(fract(x*7.1)-0.5); }
          float roofs(float a, float f, float p){ float x = a*f+p; float i = floor(x); return 0.15 + 0.85*rnd(i)*step(0.12, fract(x)) ; }
          float skyline(float a, float f, float p){ return uShape < 0.5 ? ridge(a, f, p) : uShape < 1.5 ? peaks(a, f*1.2, p+20.0) : uShape < 2.5 ? roofs(a, f*5.0, p) : 0.5; }
          float puff(vec2 p, vec2 c, float r){ vec2 d = (p-c)*vec2(1.0, 2.6); return smoothstep(r, r*0.86, length(d)); }
          void main(){
            vec3 d = normalize(vDir); float a = atan(d.x, -d.z); float y = d.y;
            vec3 col = mix(uHaze, uMid, smoothstep(0.0, 0.2, y)); col = mix(col, uTop, smoothstep(0.16, 0.75, y));
            float sun = max(dot(d, normalize(vec3(-0.45, 0.42, -0.8))), 0.0);
            col += vec3(1.0,0.82,0.5) * (pow(sun, 420.0) * 2.0 + pow(sun, 14.0) * 0.22);
            float c = 0.0;
            for (int i = 0; i < 9; i++) { float k = float(i); vec2 at = vec2(-3.0 + k*0.72, 0.2 + 0.13*fract(k*0.618));
              vec2 p = vec2(a, y); c = max(c, puff(p, at, 0.11)); c = max(c, puff(p, at + vec2(0.1, -0.008), 0.085)); c = max(c, puff(p, at - vec2(0.1, 0.012), 0.075)); }
            col = mix(col, vec3(1.0, 0.98, 0.94), c * uClouds);
            float far = skyline(a, 3.0, 1.0) * uHeight.x + 0.012; float near = (uShape > 0.5 && uShape < 1.5 ? ridge(a, 5.0, 4.0) : skyline(a, 5.0, 4.0)) * uHeight.y + 0.004;
            vec3 farCol = mix(uHaze, uFar, 0.62);
            // Snow lies on the upper part of the peaks, with a ragged edge.
            if (uShape > 0.5 && uShape < 1.5) farCol = mix(farCol, vec3(0.97, 0.985, 1.0), smoothstep(0.0, 0.012, y - far * 0.52 - 0.02 * sin(a * 47.0) * sin(a * 21.0)));
            col = mix(col, farCol, smoothstep(far+0.002, far-0.002, y));
            col = mix(col, mix(uHaze, uNear, 0.6), smoothstep(near+0.002, near-0.002, y));
            col = mix(col, uHaze, smoothstep(0.012, -0.02, y));
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  );
}

const COMPILE_WAIT_MS = 2500;
const SLOW_FRAME_MS = 45;
const REST_MS = 12;

/** One entry per tier: what casts a shadow, how many pixels the shadow map has, and how many metres it covers to each side and in depth. */
const SHADOWS: Record<Tier, { kind: "all" | "auto" | "none"; size: number; reach: number; depth: number }> = {
  high: { kind: "all", size: 2048, reach: 27, depth: 110 },
  medium: { kind: "auto", size: 512, reach: 4.2, depth: 110 },
  // Reaches nothing, so nothing is drawn into it.
  low: { kind: "none", size: 16, reach: 1, depth: 4.1 },
};

function Reflections({ sky }: { sky: string }) {
  const get = useThree((s) => s.get);
  useLayoutEffect(() => {
    const { gl, scene } = get();
    const made = reflections(gl, sky);
    scene.environment = made.texture;
    return () => {
      scene.environment = null;
      made.dispose();
    };
  }, [get, sky]);
  return null;
}

/** Builds the world for the current road. `onCompiled` is called once, when every shader is ready and drawing cannot stall. */
function World({ onCompiled }: { onCompiled: () => void }) {
  const models = use(loadModels((name) => director.progress(name)));
  const runId = useGame((s) => s.runId);
  const tier = useGame((s) => s.tier);
  const sun = useRef<DirectionalLight>(null);
  const live = useRef<GameWorld | null>(null);
  const compiling = useRef<Promise<void> | null>(null);
  const frames = useRef(0);
  const { scene, gl, camera } = useThree();
  const { colors } = useTheme();
  const place = useGame((s) => s.place);
  const [here, setHere] = useState("");
  const room = useOnline((s) => s.room);
  const mode = useGame((s) => s.mode);
  const myLook = useGame((s) => s.look);
  const looks = useRef<Partial<Record<Role, Look>>>({});
  useEffect(() => {
    looks.current = room ? Object.fromEntries(room.crew.map((p) => [p.role, p.look])) : mode === "all" ? Object.fromEntries(ROLES.map((r) => [r, myLook])) : { [mode]: myLook };
  }, [room, mode, myLook]);

  // The extra models of this place. Until they are here, the last world is gone and the loading screen stands in.
  useEffect(() => {
    let current = true;
    if (!hasPacks(packsOf(place))) director.waitFor("place");
    loadPacks(packsOf(place)).then(
      () => {
        if (!current) return;
        setHere(place);
        director.progress("place");
      },
      (error: unknown) => {
        console.error("A place could not be loaded", error);
        if (current) director.fail("load_failed");
      },
    );
    return () => void (current = false);
  }, [place]);

  useEffect(() => {
    const session = director.session;
    if (!session || !hasPacks(packsOf(session.course.placeId))) return;
    const tier = useGame.getState().tier;
    const world = new GameWorld(session.course, models, { density: tier === "high" ? 1 : 0.6, stallLogo: logoFor("pit_stops"), autoLogo: logoFor("auto") });
    world.setShadows(SHADOWS[tier].kind);
    live.current = world;
    scene.add(world.group);
    if (!compiling.current) {
      // With effects the scene is drawn into a buffer first, and that needs its own version of each shader.
      const buffer = tier === "high" ? new WebGLRenderTarget(1, 1, { type: HalfFloatType }) : null;
      gl.setRenderTarget(buffer);
      // A busy graphics chip can be very late to say that it is done. Then drawing starts anyway, at the price of one long frame.
      const done = Promise.race([gl.compileAsync(scene, camera), new Promise((resolve) => setTimeout(resolve, COMPILE_WAIT_MS))]);
      gl.setRenderTarget(null);
      compiling.current = Promise.all([done, buffer && loadEffects()]).then(() => {
        buffer?.dispose();
        director.progress("graphics");
        onCompiled();
      });
    }
    return () => {
      scene.remove(world.group);
      live.current = null;
      // Three.js waits forever for shaders that are thrown away while they compile, for example when someone starts early.
      void compiling.current?.then(() => world.dispose());
    };
  }, [models, runId, here, scene, gl, camera, onCompiled]);

  useFrame(({ camera }, delta) => {
    const events = director.tick(delta);
    const world = live.current;
    if (!world || !director.session) return;
    world.setShadows(SHADOWS[tier].kind);
    world.wear(looks.current);
    const { phase, calm } = useGame.getState();
    const paused = phase === "paused";
    world.update(paused ? 0 : Math.min(delta, 0.1), { session: director.session, events, phase, calm, camera: camera as PerspectiveCamera });
    if (sun.current) {
      sun.current.position.set(world.focus.x + SUN[0], world.focus.y + SUN[1], world.focus.z + SUN[2]);
      sun.current.target.position.copy(world.focus);
      sun.current.target.updateMatrixWorld();
    }
    // Show the scene only after it has really been drawn.
    if (frames.current < 3 && ++frames.current === 3) director.progress("first frame");
  });

  const { kind, size, reach, depth } = SHADOWS[tier];
  // Taking the shadow light away in the middle of a run would rebuild every shader and freeze the picture, so it stays, empty.
  const [shadowed] = useState(kind !== "none");
  return (
    <directionalLight key={kind} ref={sun} intensity={colors.sunPower} color={colors.sun} castShadow={shadowed || kind !== "none"} shadow-mapSize={[size, size]} shadow-bias={-0.0004} shadow-normalBias={0.03}>
      <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach, -reach, 4, depth]} />
    </directionalLight>
  );
}

/**
 * Asks for frames, measures them, and lets the governor choose between sharper, lighter and an even 30 a second.
 * It starts when the shaders are ready, so the page stays responsive until then.
 */
function Loop({ running, setSharpness }: { running: boolean; setSharpness: (dpr: number) => void }) {
  const get = useThree((s) => s.get);
  const gl = useThree((s) => s.gl);
  const dpr = useThree((s) => s.viewport.dpr);
  const quality = useGame((s) => s.quality);
  const governor = useRef<Governor | null>(null);

  useEffect(() => {
    const g = new Governor(useGame.getState().tier, Math.max(1, window.devicePixelRatio), quality !== "auto");
    governor.current = g;
    setSharpness(g.pace.sharpness);
  }, [quality, setSharpness]);

  useEffect(() => {
    if (!running) return;
    const { clock } = get();
    let request = 0;
    let rest: ReturnType<typeof setTimeout> | undefined;
    let last = performance.now();
    clock.elapsedTime = last / 1000;
    const second = { frames: 0, time: 0, worst: 0, work: 0 };
    const frame = (now: number) => {
      const gap = now - last;
      // Browsers put drawing before network messages. A device that only just manages a frame at a time would read one message
      // per frame while the server sends 20 a second, and fall further and further behind. A short rest lets it catch up.
      if (gap > SLOW_FRAME_MS) rest = setTimeout(() => (request = requestAnimationFrame(frame)), REST_MS);
      else request = requestAnimationFrame(frame);
      // Every second, third or fourth screen refresh, so that frames come evenly spaced.
      if (gap <= 0 || (governor.current?.pace.even && gap < 30)) return;
      last = now;
      const began = performance.now();
      get().advance(now / 1000);
      const { calls, triangles } = gl.info.render;
      gl.info.reset();
      // A long gap is a hidden tab, not a slow device.
      if (gap > 500) return;
      second.frames++;
      director.perf.gaps.push(gap);
      if (director.perf.gaps.length > 1200) director.perf.gaps.shift();
      second.time += gap;
      second.worst = Math.max(second.worst, gap);
      second.work += performance.now() - began;
      if (second.time < 1000) return;
      const fps = (second.frames * 1000) / second.time;
      const work = second.work / second.frames;
      const { phase } = useGame.getState();
      if (phase === "playing" && governor.current?.measure(fps, work)) {
        const { tier, sharpness } = governor.current.pace;
        useGame.setState({ tier });
        setSharpness(sharpness);
      }
      Object.assign(director.perf, { fps, worstMs: second.worst, workMs: work, calls, triangles, sharpness: gl.getPixelRatio(), even: governor.current?.pace.even ?? false });
      Object.assign(second, { frames: 0, time: 0, worst: 0, work: 0 });
    };
    request = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(request);
      clearTimeout(rest);
    };
  }, [running, get, gl, setSharpness]);

  // Changing the sharpness clears the canvas. Draw it again before anyone sees that.
  useLayoutEffect(() => {
    if (running) get().advance(get().clock.elapsedTime);
  }, [dpr, running, get]);
  return null;
}

export default function GameCanvas() {
  const tier = useGame((s) => s.tier);
  const ready = useGame((s) => s.ready);
  const { colors, horizon, scenery } = useTheme();
  const [compiled, setCompiled] = useState(false);
  const [sharpness, setSharpness] = useState(1);
  const onCompiled = useCallback(() => setCompiled(true), []);
  useEffect(() => {
    director.progress("code");
    return letGo;
  }, []);
  return (
    <Canvas
      className={`!absolute inset-0 transition-opacity duration-500 ${ready ? "" : "opacity-0"}`}
      style={{ touchAction: "none" }}
      frameloop="never"
      shadows={{ type: PCFShadowMap }}
      dpr={sharpness}
      gl={(defaults) => {
        const context = (defaults.canvas as HTMLCanvasElement).getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance" });
        if (!context) {
          director.fail("unsupported");
          throw new Error("WebGL 2 is not available");
        }
        const gl = new WebGLRenderer({ ...defaults, context, antialias: true, powerPreference: "high-performance" });
        gl.toneMapping = NeutralToneMapping;
        // The loop resets the counters, because post-processing draws several passes per frame.
        gl.info.autoReset = false;
        return gl;
      }}
      camera={{ fov: 46, near: 0.3, far: 600, position: [4, 3, 7] }}
      onCreated={({ gl }) => {
        gl.toneMapping = NeutralToneMapping;
        const el = gl.domElement;
        el.setAttribute("aria-hidden", "true");
        el.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          director.fail("context_lost");
        });
        el.addEventListener("webglcontextrestored", () => director.recovered());
      }}
    >
      <color attach="background" args={[colors.haze]} />
      <fog attach="fog" args={[colors.haze, scenery.fog[0], scenery.fog[1]]} />
      <hemisphereLight args={[colors.air, colors.ground, 0.75]} />
      <Sky colors={colors} horizon={horizon} />
      <Reflections sky={colors.glow} />
      <Suspense fallback={null}>
        <World onCompiled={onCompiled} />
      </Suspense>
      {tier === "high" && (
        <Suspense fallback={null}>
          <Effects />
        </Suspense>
      )}
      <Loop running={compiled} setSharpness={setSharpness} />
    </Canvas>
  );
}
