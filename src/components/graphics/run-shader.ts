import { clock, effect, frameLoop, init, sampler, surface, texture } from "vgpu";

type Shader = Parameters<typeof effect>[1];
type Params = Record<string, number | number[]>;

type Options = {
  label: string;
  params: Params;
  /** What changed since the last picture. */
  step: (seconds: number) => Params;
  /** A picture for the shader, as `art` with the sampler `bilinear`. */
  art?: ImageBitmap;
};

/** Draws a full-canvas shader about 30 times a second until `stop`. Rejects without a usable WebGPU adapter. */
export async function runShader(canvas: HTMLCanvasElement, shader: Shader, { label, params, step, art }: Options) {
  const gpu = await init();
  try {
    const target = surface(gpu, canvas, { dpr: [1, 1.5], alphaMode: "premultiplied", clearColor: [0, 0, 0, 0] });
    const set: Record<string, unknown> = { params };
    if (art) {
      const picture = texture(gpu, { kind: "2d", size: [art.width, art.height], format: "rgba8unorm", usage: ["texture_binding", "copy_dst", "render_attachment"], label });
      gpu.device.gpu.queue.copyExternalImageToTexture({ source: art }, { texture: picture.gpu }, [art.width, art.height]);
      Object.assign(set, { art: picture, bilinear: sampler(gpu, { magFilter: "linear", minFilter: "linear" }) });
    }
    const picture = effect(gpu, shader, { label, set: set as { params: Params } });
    await picture.compile(target);
    const time = clock(gpu);
    const loop = frameLoop(
      gpu,
      (frame) => {
        picture.set({ params: step(time.time) });
        frame.pass(target, picture);
      },
      { fps: 30 },
    );
    return () => { loop.stop(); gpu.dispose(); };
  } catch (error) {
    gpu.dispose();
    throw error;
  }
}
