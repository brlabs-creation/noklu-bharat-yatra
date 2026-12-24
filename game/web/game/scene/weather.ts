import type { Weather } from "@auto-chaos/game-core";
import { BufferAttribute, BufferGeometry, LineSegments, Points, ShaderMaterial, type Object3D, type Vector3 } from "three";

const BOX = 26;
const KINDS = {
  rain: { count: 900, fall: 26, drift: 3, size: 0, length: 0.7, color: "0.85, 0.93, 1.0", alpha: 0.42 },
  snow: { count: 900, fall: 2.4, drift: 1.6, size: 70, length: 0, color: "1.0, 1.0, 1.0", alpha: 0.95 },
  dust: { count: 260, fall: 0.35, drift: 9, size: 62, length: 0, color: "0.93, 0.74, 0.47", alpha: 0.5 },
} as const;

/** Rain, snow or blowing dust in a box around the camera. One draw call, and every drop moves on the graphics chip. */
export class WeatherSystem {
  readonly object: Object3D | null = null;
  private readonly material: ShaderMaterial | null = null;
  private readonly geometry: BufferGeometry | null = null;

  constructor(kind: Weather, density: number) {
    if (kind === "clear" || kind === "mist") return;
    const k = KINDS[kind];
    const count = Math.round(k.count * density);
    const lines = k.length > 0;
    const seeds = new Float32Array(count * (lines ? 2 : 1) * 3);
    const ends = new Float32Array(count * (lines ? 2 : 1));
    for (let i = 0; i < count; i++) {
      const at = [0, 1, 2].map((n) => Math.abs(Math.sin((i + 1) * (12.9898 + n * 31.7)) * 43758.5453) % 1);
      for (let e = 0; e < (lines ? 2 : 1); e++) {
        const v = lines ? i * 2 + e : i;
        seeds.set(at, v * 3);
        ends[v] = e;
      }
    }
    this.geometry = new BufferGeometry().setAttribute("position", new BufferAttribute(seeds, 3)).setAttribute("end", new BufferAttribute(ends, 1));
    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uCentre: { value: null }, uSpeed: { value: 0 } },
      vertexShader: `attribute float end; uniform float uTime; uniform vec3 uCentre; varying float vNear;
        void main(){
          float b = ${BOX.toFixed(1)};
          vec3 p = position * b;
          p.y -= uTime * ${k.fall.toFixed(2)} * (0.8 + 0.4 * position.x);
          p.x += uTime * ${k.drift.toFixed(2)} + ${kind === "snow" ? "sin(uTime * 1.3 + position.z * 40.0) * 0.6" : "0.0"};
          p = mod(p - uCentre, b) - 0.5 * b + uCentre;
          p.y += end * ${k.length.toFixed(2)}; p.x -= end * ${(k.length * 0.12).toFixed(3)};
          vec4 v = viewMatrix * vec4(p, 1.0);
          vNear = smoothstep(0.8, 3.0, -v.z) * smoothstep(b * 0.62, b * 0.4, length(p - uCentre));
          gl_PointSize = ${k.size.toFixed(1)} * (0.6 + 0.8 * position.z) / max(1.0, -v.z);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying float vNear;
        void main(){
          float a = ${k.alpha.toFixed(2)} * vNear;
          ${lines ? "" : `a *= smoothstep(0.5, ${kind === "dust" ? "0.0" : "0.3"}, length(gl_PointCoord - 0.5));`}
          gl_FragColor = vec4(${k.color}, a);
          #include <colorspace_fragment>
        }`,
    });
    const object = lines ? new LineSegments(this.geometry, this.material) : new Points(this.geometry, this.material);
    object.frustumCulled = false;
    object.renderOrder = 5;
    this.object = object;
  }

  update(time: number, eye: Vector3) {
    if (!this.material) return;
    this.material.uniforms.uTime!.value = time;
    this.material.uniforms.uCentre!.value = eye;
  }

  dispose() {
    this.geometry?.dispose();
    this.material?.dispose();
  }
}
