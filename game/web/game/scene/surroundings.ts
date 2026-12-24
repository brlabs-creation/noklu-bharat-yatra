import { CubeCamera, DoubleSide, HalfFloatType, Color, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene, WebGLCubeRenderTarget, type Texture, type WebGLRenderer } from "three";

/** Soft panels of light around the world: [colour, brightness, position, size]. */
const PANELS = [
  ["#fff4dd", 3, [4, 5, 3], [4, 3]],
  ["#ffffff", 1.4, [-5, 3, 2], [2, 5]],
  ["#e8b777", 0.8, [0, -4, 0], [12, 12]],
] as const;

/** Draws what shiny things reflect, once, into a tiny texture. */
export function reflections(gl: WebGLRenderer, sky: string): { texture: Texture; dispose(): void } {
  const studio = new Scene();
  studio.background = new Color(sky);
  for (const [color, power, [x, y, z], [w, h]] of PANELS) {
    const panel = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide, toneMapped: false }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const cube = new WebGLCubeRenderTarget(64, { type: HalfFloatType });
  new CubeCamera(0.1, 100, cube).update(gl, studio);
  const maker = new PMREMGenerator(gl);
  const map = maker.fromCubemap(cube.texture);
  maker.dispose();
  cube.dispose();
  studio.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    (o.material as MeshBasicMaterial).dispose();
  });
  return { texture: map.texture, dispose: () => map.dispose() };
}
