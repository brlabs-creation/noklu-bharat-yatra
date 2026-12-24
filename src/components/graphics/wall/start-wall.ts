import { runShader } from "../run-shader";
import wallShader from "./wall.wgsl";

export type WallHandle = { touch: (x: number, y: number) => void; leave: () => void; tap: (x: number, y: number) => void; stop: () => void };

/** The same file the section shows as its background. */
const artwork = "/assets/backgrounds/noklu-checker.svg";

async function picture() {
  const image = new Image(1920, 1200);
  image.src = artwork;
  await image.decode();
  const flat = document.createElement("canvas");
  flat.width = 1920;
  flat.height = 1200;
  flat.getContext("2d")!.drawImage(image, 0, 0, 1920, 1200);
  return createImageBitmap(flat);
}

/** Turns the artwork to jelly on `canvas`. Positions are CSS pixels inside it. Rejects without a usable WebGPU adapter. */
export async function startWall(canvas: HTMLCanvasElement): Promise<WallHandle> {
  let now = 0;
  let tapAt = -60;
  let tap = [0, 0];
  let press = 0;
  let touched = false;
  let goal = [0, 0];
  let at = [0, 0];
  const params = () => ({
    time: now,
    tapped: now - tapAt,
    press,
    size: [Math.max(canvas.clientWidth, 1), Math.max(canvas.clientHeight, 1)],
    pointer: at,
    tap,
  });
  const step = (time: number) => {
    now = time;
    press += ((touched ? 1 : 0) - press) * 0.08;
    at = [at[0] + (goal[0] - at[0]) * 0.16, at[1] + (goal[1] - at[1]) * 0.16];
    return params();
  };
  const stop = await runShader(canvas, wallShader, { label: "jelly wall", params: params(), step, art: await picture() });
  return {
    touch: (x, y) => {
      goal = [x, y];
      if (press < 0.02) at = goal;
      touched = true;
    },
    leave: () => { touched = false; },
    tap: (x, y) => { tap = [x, y]; tapAt = now; },
    stop,
  };
}
