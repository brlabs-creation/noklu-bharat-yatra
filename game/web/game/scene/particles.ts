import { BoxGeometry, CanvasTexture, Color, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, Euler, type BufferGeometry, type Camera } from "three";

type Particle = { pos: Vector3; vel: Vector3; spin: number; size: number; life: number; max: number; gravity: number; floor: number };

export type Burst = {
  count: number;
  colors: readonly string[];
  speed: number;
  up: number;
  size: number;
  life: number;
  gravity?: number;
  /** Starting velocity shared by the whole burst, for example the auto's own speed. */
  carry?: Vector3;
};

/** `turn` tumbles like a plank, `face` always looks at the camera, `along` points the way it flies. */
type Pose = "turn" | "face" | "along";

const palette = new Map<string, Color>();
const colorOf = (hex: string) => {
  let c = palette.get(hex);
  if (!c) palette.set(hex, (c = new Color(hex)));
  return c;
};

/** A flat painted puff with a soft edge. */
function dab(): CanvasTexture {
  const el = document.createElement("canvas");
  el.width = el.height = 64;
  const c = el.getContext("2d")!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 31);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.4, "rgba(255,255,255,0.92)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new CanvasTexture(el);
}

/** A fixed ring of particles drawn in one call. The oldest one is reused when the ring is full. */
class Emitter {
  readonly mesh: InstancedMesh<BufferGeometry, MeshBasicMaterial>;
  private readonly items: Particle[];
  private next = 0;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly scale = new Vector3();
  private readonly toFace = new Vector3();
  private readonly toPuff = new Vector3();
  private readonly ahead = new Vector3(0, 0, -1);
  private readonly way = new Vector3();

  constructor(geometry: BufferGeometry, material: MeshBasicMaterial, capacity: number, private readonly pose: Pose) {
    this.mesh = new InstancedMesh(geometry, material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.items = Array.from({ length: capacity }, () => ({ pos: new Vector3(), vel: new Vector3(), spin: 0, size: 0, life: 0, max: 1, gravity: 0, floor: -99 }));
    for (let i = 0; i < capacity; i++) this.mesh.setColorAt(i, colorOf("#ffffff"));
  }

  burst(at: Vector3, floor: number, b: Burst) {
    for (let i = 0; i < b.count; i++) {
      const index = this.next;
      this.next = (this.next + 1) % this.items.length;
      const p = this.items[index]!;
      const angle = Math.random() * Math.PI * 2;
      const speed = b.speed * (0.4 + Math.random() * 0.8);
      p.pos.copy(at);
      p.vel.set(Math.cos(angle) * speed, b.up * (0.5 + Math.random() * 0.8), Math.sin(angle) * speed);
      if (b.carry) p.vel.add(b.carry);
      p.spin = Math.random() * 12 - 6;
      p.size = b.size * (0.6 + Math.random() * 0.8);
      p.life = p.max = b.life * (0.7 + Math.random() * 0.6);
      p.gravity = b.gravity ?? 14;
      p.floor = floor;
      this.mesh.setColorAt(index, colorOf(b.colors[i % b.colors.length]!));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** Whether this puff is between the camera and the jelly's face. */
  private hides(p: Particle, camera: Camera, face: Vector3): boolean {
    this.toFace.copy(face).sub(camera.position);
    this.toPuff.copy(p.pos).sub(camera.position);
    const far = this.toFace.length();
    const along = this.toPuff.dot(this.toFace) / far;
    if (along <= 0 || along > far + 0.2) return false;
    const off = this.toPuff.lengthSq() - along * along;
    return off < (0.62 * (along / far) + p.size) ** 2;
  }

  update(dt: number, camera: Camera, face: Vector3 | null) {
    let alive = false;
    this.items.forEach((p, i) => {
      if (p.life > 0) {
        alive = true;
        p.life -= dt;
        p.vel.y -= p.gravity * dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.pos.y < p.floor) {
          p.pos.y = p.floor;
          p.vel.set(p.vel.x * 0.6, Math.abs(p.vel.y) * 0.35, p.vel.z * 0.6);
        }
      }
      const t = Math.max(0, p.life / p.max);
      let size = p.size * Math.min(1, t * 2.2);
      if (this.pose === "face") {
        this.q.copy(camera.quaternion);
        // A puff right in front of the camera would be a ball, so it shrinks away.
        size *= Math.min(1, p.pos.distanceTo(camera.position) / 7);
        if (size > 0 && face && this.hides(p, camera, face)) size = 0;
      } else if (this.pose === "along") {
        if (t > 0) this.q.setFromUnitVectors(this.ahead, this.way.copy(p.vel).normalize());
      } else this.q.setFromEuler(this.e.set(p.spin * t, p.spin * t * 1.3, 0));
      this.m.compose(p.pos, this.q, this.scale.setScalar(size));
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.visible = alive;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

export class Particles {
  readonly blobs = new Emitter(new PlaneGeometry(2.3, 2.3), new MeshBasicMaterial({ map: dab(), transparent: true, depthWrite: false, toneMapped: false }), 220, "face");
  readonly planks = new Emitter(new BoxGeometry(2.6, 0.5, 0.22), new MeshBasicMaterial({ toneMapped: false }), 90, "turn");
  /** Lines of wind. */
  readonly streaks = new Emitter(new BoxGeometry(0.05, 0.05, 1.7), new MeshBasicMaterial({ toneMapped: false }), 24, "along");

  update(dt: number, camera: Camera, face: Vector3 | null) {
    this.blobs.update(dt, camera, face);
    this.planks.update(dt, camera, null);
    this.streaks.update(dt, camera, null);
  }

  dispose() {
    this.blobs.dispose();
    this.planks.dispose();
    this.streaks.dispose();
  }
}
