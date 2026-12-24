import { runShader } from "../run-shader";
import jellyShader from "./jelly.wgsl";

export type Rgb = [number, number, number];
export type JellyHandle = { poke: (x: number, y: number) => void; stop: () => void };

/** Draws the jelly on `canvas`. Rejects when the browser has no usable WebGPU adapter. */
export async function startJelly(canvas: HTMLCanvasElement, body: Rgb, deep: Rgb): Promise<JellyHandle> {
  const aspect = () => canvas.clientWidth / Math.max(canvas.clientHeight, 1);
  const goal = { x: 0, y: 0 };
  const at = { x: 0, y: 0 };
  const stop = await runShader(canvas, jellyShader, {
    label: "jelly",
    params: { time: 0, aspect: aspect(), poke: [0, 0], body, deep },
    step: (time) => {
      at.x += (goal.x - at.x) * 0.12;
      at.y += (goal.y - at.y) * 0.12;
      return { time, aspect: aspect(), poke: [at.x, at.y] };
    },
  });
  return { poke: (x, y) => { goal.x = x; goal.y = y; }, stop };
}
