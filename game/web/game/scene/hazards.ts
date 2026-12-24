import { RULES, branchOffset, crossOffset, hazardPosition, placeById, type Course, type Drop, type Hazard, type SimState } from "@auto-chaos/game-core";
import { BufferGeometry, Color, Float32BufferAttribute, Group, Matrix4, MeshBasicMaterial, InstancedMesh, MeshStandardMaterial, ConeGeometry, TorusGeometry } from "three";
import { Pool, type ModelLibrary } from "./assets";
import type { RoadFrame } from "./frame";

const AHEAD = 210;
const BEHIND = 16;
const CAPACITY = 16;
const ARROWS = 16;
const ARROW_GAP = 6;

/** Colour of a drop on the road. It keeps the same colour while it flies to the auto. */
export const dropColor = (d: Drop) => (d.high ? HIGH_COLOR : DROP_COLORS[d.id % DROP_COLORS.length]!);

const DROP_COLORS = ["#ff4f9a", "#35c9ff", "#8ce03a", "#b07bff"].map((c) => new Color(c));
const HIGH_COLOR = new Color("#ffc21a");

/** Draws hazards, their warnings and the jelly drops straight from the match state. */
export class HazardSystem {
  readonly group = new Group();
  private readonly pools: Record<string, Pool>;
  private readonly water = new MeshStandardMaterial({ color: "#3fb7ee", roughness: 0.04, metalness: 0.1, envMapIntensity: 1.6 });
  private readonly dropSkin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.15, emissive: "#ffffff", emissiveIntensity: 0.12, envMapIntensity: 1.2 });
  private readonly chevrons: InstancedMesh<BufferGeometry, MeshBasicMaterial>;
  /** Arrows along the lane the Navigator marked. */
  private readonly arrows: InstancedMesh<BufferGeometry, MeshBasicMaterial>;
  private readonly markers: InstancedMesh<ConeGeometry, MeshBasicMaterial>;
  private readonly targets: InstancedMesh<TorusGeometry, MeshBasicMaterial>;
  private readonly m = new Matrix4();
  private firstHazard = 0;
  private firstDrop = 0;

  constructor(private readonly course: Course, private readonly frame: RoadFrame, models: ModelLibrary) {
    const pool = (name: string, capacity = CAPACITY, material?: MeshStandardMaterial, shadow = true) => new Pool(models.parts(name), capacity, { material, shadow });
    this.pools = {
      pothole: pool("pothole", CAPACITY, undefined, false),
      breaker: pool("breaker"),
      water: pool("water", CAPACITY, this.water, false),
      barrier: pool("barrier", 24),
      cone: pool("cone", 48),
      special: pool(placeById(course.placeId).treat.model, 10),
      drop: pool("pickup", 110, this.dropSkin),
    };
    const flat = new Set(["ice", "sand_drift", "mud", "salt"]);
    for (const skin of new Set(course.hazards.map((h) => h.skin))) if (skin && !this.pools[skin]) this.pools[skin] = pool(skin, CAPACITY, undefined, !flat.has(skin));
    Object.values(this.pools).forEach((p) => this.group.add(p.group));

    // A painted arrowhead on the road, repeated in front of solid hazards.
    const chevron = new BufferGeometry();
    chevron.setAttribute("position", new Float32BufferAttribute([-0.9, 0, 0.45, 0, 0, -0.25, 0, 0, 0.2, -0.9, 0, 0.9, 0.9, 0, 0.45, 0.9, 0, 0.9], 3));
    chevron.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 5, 4]);
    this.chevrons = new InstancedMesh(chevron, new MeshBasicMaterial({ color: "#ff5a36", transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 96);
    const arrow = new BufferGeometry();
    arrow.setAttribute("position", new Float32BufferAttribute([0, 0, -1.1, -0.95, 0, 0.1, 0.95, 0, 0.1, -0.36, 0, 0.1, 0.36, 0, 0.1, -0.36, 0, 1.2, 0.36, 0, 1.2], 3));
    arrow.setIndex([0, 1, 2, 3, 5, 4, 4, 5, 6]);
    this.arrows = new InstancedMesh(arrow, new MeshBasicMaterial({ color: "#2ff0b4", transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, toneMapped: false }), ARROWS);
    this.markers = new InstancedMesh(new ConeGeometry(0.42, 0.8, 4).rotateX(Math.PI), new MeshBasicMaterial({ color: "#ff2f5f", toneMapped: false }), 8);
    this.targets = new InstancedMesh(new TorusGeometry(1.5, 0.09, 6, 32).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: "#ff2f5f", toneMapped: false }), 8);
    for (const mesh of [this.chevrons, this.arrows, this.markers, this.targets]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  castShadows(on: boolean) {
    for (const p of Object.values(this.pools)) p.castShadows(on);
  }

  /** World offset of a hazard from the main centre line. */
  offsetOf(h: Pick<Hazard, "branch" | "x">, s: number): number {
    return branchOffset(this.course, h.branch, s) + h.x;
  }

  /** `clear` leaves out what stands behind the auto, where the camera of the results is. */
  update(time: number, viewS: number, st: Readonly<SimState>, clear = false) {
    const { course, frame, m, pools } = this;
    for (const p of Object.values(pools)) p.begin();
    let chevrons = 0;
    let marks = 0;

    while (this.firstHazard < course.hazards.length && course.hazards[this.firstHazard]!.s < viewS - 60) this.firstHazard++;
    for (let i = this.firstHazard; i < course.hazards.length; i++) {
      const h = course.hazards[i]!;
      if (h.s > viewS + AHEAD) break;
      const at = hazardPosition(h, viewS);
      if (at < viewS - BEHIND || at > viewS + AHEAD || (clear && at < viewS - 1.5)) continue;
      const status = st.hazards[h.id];
      const offset = this.offsetOf(h, at);
      // A barrier that was hit has burst into debris, so it is no longer drawn.
      const hit = status === 1 || status === 3;
      const smashed = h.kind === "barrier" && hit && !h.cross;
      if (!smashed) {
        switch (h.kind) {
          case "barrier":
            if (h.cross) {
              // It walks in from the side, and hops back out of the way when it was bumped.
              const away = crossOffset(h, viewS) + (hit ? Math.sign(h.cross) * 3 : 0);
              const walking = Math.abs(away) > 0.05 && !hit;
              pools[h.skin!]!.put(frame.matrix(at, offset + away, walking ? Math.abs(Math.sin(time * 7)) * 0.08 : 0, h.cross > 0 ? Math.PI : 0, 1, m));
              if (hit) break;
            } else pools[h.skin ?? "barrier"]!.put(frame.matrix(at, offset, 0, 0, 1, m));
            pools.cone!.put(frame.matrix(at - 2.4, offset - 0.85, 0, 0, 1, m));
            pools.cone!.put(frame.matrix(at - 2.4, offset + 0.85, 0, 0, 1, m));
            break;
          case "traffic": {
            const shaken = status === 1 ? Math.sin(time * 40) * 0.05 : 0;
            const bob = Math.abs(Math.sin(time * 9 + h.id)) * 0.035;
            pools[h.skin!]!.put(frame.matrix(at, offset, bob, (h.closing > 1 ? Math.PI : 0) + shaken, 1, m));
            break;
          }
          default:
            pools[h.skin ?? h.kind]!.put(frame.matrix(at, offset, 0, h.kind === "breaker" ? 0 : h.id * 1.3, 1, m));
        }
      }
      if (h.kind === "barrier" && !hit) {
        for (const back of [9, 12.5, 16]) {
          if (chevrons < 96) this.chevrons.setMatrixAt(chevrons++, frame.matrix(at - back, this.offsetOf(h, at - back), 0.03, 0, 1, m));
        }
      }
      if (status === 0 && at > viewS && st.pinged.includes(h.id) && marks < 8) {
        const lift = 2.7 + Math.sin(time * 7) * 0.25 + (h.kind === "traffic" ? 1 : 0);
        this.markers.setMatrixAt(marks, frame.matrix(at, offset, lift, time * 3, 1, m));
        this.targets.setMatrixAt(marks, frame.matrix(at, offset, 0.1, 0, 1 + Math.sin(time * 7) * 0.08, m));
        marks++;
      }
    }

    while (this.firstDrop < course.drops.length && course.drops[this.firstDrop]!.s < viewS - BEHIND) this.firstDrop++;
    for (let i = this.firstDrop; i < course.drops.length; i++) {
      const d = course.drops[i]!;
      if (d.s > viewS + AHEAD) break;
      if (st.drops[d.id]) continue;
      const up = (d.high ? 3.5 : 0.95) + Math.sin(time * 3.4 + d.id * 0.7) * 0.12;
      if (d.special) {
        pools.special!.put(frame.matrix(d.s, this.offsetOf(d, d.s), up + 0.25, time * 1.6 + d.id, 2.4, m), undefined, d.s < viewS + 40);
        continue;
      }
      pools.drop!.put(frame.matrix(d.s, this.offsetOf(d, d.s), up, time * 2.2 + d.id, d.high ? 1.5 : 1.25, m), dropColor(d), d.s < viewS + 40);
    }

    let arrows = 0;
    if (st.mark !== null) {
      // They roll towards the obstacle, so the eye follows them.
      const roll = (time * 6) % ARROW_GAP;
      for (let at = viewS + 7 + roll; at < st.markUntil - 2 && arrows < ARROWS; at += ARROW_GAP) this.arrows.setMatrixAt(arrows++, frame.matrix(at, branchOffset(course, st.branch, at) + st.mark * RULES.road.laneOffset, 0.05, 0, 1, m));
    }

    for (const p of Object.values(pools)) p.end();
    this.arrows.count = arrows;
    this.chevrons.count = chevrons;
    this.markers.count = this.targets.count = marks;
    for (const mesh of [this.chevrons, this.arrows, this.markers, this.targets]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    Object.values(this.pools).forEach((p) => p.dispose());
    this.water.dispose();
    this.dropSkin.dispose();
    for (const mesh of [this.chevrons, this.arrows, this.markers, this.targets]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
}
