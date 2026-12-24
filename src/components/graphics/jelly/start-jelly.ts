import { clock, effect, frameLoop, init, surface } from "vgpu";
import jellyShader from "./jelly.wgsl";

export type Rgb = [number, number, number];
export type JellyHandle = { poke: (x: number, y: number) => void; stop: () => void };

/** Draws the jelly on `canvas`. Rejects when the browser has no usable WebGPU adapter. */
export async function startJelly(canvas: HTMLCanvasElement, body: Rgb, deep: Rgb): Promise<JellyHandle> {
  const gpu = await init();
  try {
    const target = surface(gpu, canvas, { dpr: [1, 1.5], alphaMode: "premultiplied", clearColor: [0, 0, 0, 0] });
    const aspect = () => canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    const goal = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    const jelly = effect(gpu, jellyShader, {
      label: "jelly",
      set: { params: { time: 0, aspect: aspect(), poke: [0, 0], body, deep } },
    });
    await jelly.compile(target);

    const time = clock(gpu);
    const loop = frameLoop(
      gpu,
      (frame) => {
        at.x += (goal.x - at.x) * 0.12;
        at.y += (goal.y - at.y) * 0.12;
        jelly.set({ params: { time: time.time, aspect: aspect(), poke: [at.x, at.y] } });
        frame.pass(target, jelly);
      },
      { fps: 30 },
    );

    return {
      poke: (x, y) => { goal.x = x; goal.y = y; },
      stop: () => { loop.stop(); gpu.dispose(); },
    };
  } catch (error) {
    gpu.dispose();
    throw error;
  }
}
