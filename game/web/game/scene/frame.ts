import type { Course } from "@auto-chaos/game-core";
import { Euler, Matrix4, Quaternion, Vector3 } from "three";

const BEFORE = 80;

/** Turns (distance along the road, sideways offset) into world space. Built once per course. */
export class RoadFrame {
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly z: Float32Array;
  private readonly h: Float32Array;

  constructor(course: Course) {
    const n = BEFORE + course.curvature.length;
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.z = new Float32Array(n);
    this.h = new Float32Array(n);
    let [x, z, h] = [0, BEFORE, 0];
    for (let i = 0; i < n; i++) {
      const s = i - BEFORE;
      h += s > 0 ? (course.curvature[s] ?? 0) : 0;
      const rolling = Math.min(1, Math.max(0, (s - 20) / 80));
      this.x[i] = x;
      this.z[i] = z;
      this.y[i] = rolling * (1.7 * Math.sin(s / 62) + 0.9 * Math.sin(s / 34 + 1));
      this.h[i] = h;
      x += Math.sin(h);
      z -= Math.cos(h);
    }
  }

  private sample(a: Float32Array, s: number): number {
    const f = Math.min(a.length - 1.001, Math.max(0, s + BEFORE));
    const i = Math.floor(f);
    return a[i]! + (a[i + 1]! - a[i]!) * (f - i);
  }

  heading(s: number): number {
    return this.sample(this.h, s);
  }

  pitch(s: number): number {
    return Math.atan((this.sample(this.y, s + 1.5) - this.sample(this.y, s - 1.5)) / 3);
  }

  point(s: number, offset: number, up: number, out: Vector3): Vector3 {
    const h = this.heading(s);
    return out.set(this.sample(this.x, s) + Math.cos(h) * offset, this.sample(this.y, s) + up, this.sample(this.z, s) + Math.sin(h) * offset);
  }

  private readonly euler = new Euler(0, 0, 0, "YXZ");
  private readonly quat = new Quaternion();
  private readonly pos = new Vector3();
  private readonly size = new Vector3();

  /** Orientation that faces along the road. `yaw` is added clockwise, seen from above. */
  rotation(s: number, yaw: number, out: Quaternion): Quaternion {
    return out.setFromEuler(this.euler.set(this.pitch(s), -this.heading(s) - yaw, 0));
  }

  matrix(s: number, offset: number, up: number, yaw: number, scale: number, out: Matrix4): Matrix4 {
    return out.compose(this.point(s, offset, up, this.pos), this.rotation(s, yaw, this.quat), this.size.setScalar(scale));
  }
}
