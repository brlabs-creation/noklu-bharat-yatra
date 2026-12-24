import { forkAt, forkSpread, type Course } from "@auto-chaos/game-core";
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import type { RoadFrame } from "./frame";
import { BANK, FAR_BANK, FLAT, SHORE, type Land } from "./land";
import { ROAD_TEXTURE, roadTexture } from "./textures";

const SEGMENT = 24;
const SEGMENTS = 13;
const ROWS = 12;
const HALF = ROAD_TEXTURE.width / 2;

/** Same as the road, so the land can never cut through the tarmac on a hill. */
const GROUND_ROWS = ROWS;
/** Sideways strips of land. Separate vertices per strip give crisp field edges. */
const STRIPS = [-128, -92, -62, -FAR_BANK, -SHORE, -FLAT, -BANK, 0, BANK, FLAT, SHORE, FAR_BANK, 62, 92, 128];
const DIRT = new Color("#ffc08a");

const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

type Paint = { fields: Color[]; verge: [Color, Color]; asphalt: Color; water: [Color, Color] };
const WATER = { sea: ["#23a8cf", "#2fb4d6"], canal: ["#3d9c98", "#46a69f"], lake: ["#3b9fd0", "#48abd8"], river: ["#4ba7b8", "#55b1c0"] } as const;

class Segment {
  readonly group = new Group();
  private readonly road: BufferGeometry;
  private readonly ground: BufferGeometry;
  private readonly roadMesh: Mesh;
  index = -999;

  constructor(roadMaterial: MeshStandardMaterial, groundMaterial: MeshStandardMaterial) {
    // Two ribbons of two columns. On the plain road they meet in the middle, at a fork they part.
    this.road = grid(2, 2, ROWS, true);
    this.ground = grid(STRIPS.length - 1, 2, GROUND_ROWS, false);
    this.roadMesh = new Mesh(this.road, roadMaterial);
    const groundMesh = new Mesh(this.ground, groundMaterial);
    this.roadMesh.receiveShadow = groundMesh.receiveShadow = true;
    // The points are already in world space, so there is nothing to move.
    this.group.matrixAutoUpdate = this.roadMesh.matrixAutoUpdate = groundMesh.matrixAutoUpdate = false;
    this.group.add(this.roadMesh, groundMesh);
  }

  build(index: number, course: Course, frame: RoadFrame, land: Land, paint: Paint) {
    this.index = index;
    const p = new Vector3();
    const c = new Color();
    const s0 = index * SEGMENT;

    const pos = this.road.attributes.position as BufferAttribute;
    const uv = this.road.attributes.uv as BufferAttribute;
    const col = this.road.attributes.color as BufferAttribute;
    let v = 0;
    for (const side of [-1, 1]) {
      for (let r = 0; r <= ROWS; r++) {
        const s = s0 + (r / ROWS) * SEGMENT;
        const fork = forkAt(course, s);
        const spread = fork ? forkSpread(fork, s) : 0;
        const risky = fork && (fork.risky === "left" ? -1 : 1) === side;
        const centre = side * spread;
        const inner = side < 0 ? Math.min(centre + HALF, 0) : Math.max(centre - HALF, 0);
        const edges = side < 0 ? [centre - HALF, inner] : [inner, centre + HALF];
        c.copy(paint.asphalt).lerp(DIRT, risky ? ease(1.5, 7, spread) : 0);
        for (const edge of edges) {
          frame.point(s, edge, 0, p);
          pos.setXYZ(v, p.x, p.y, p.z);
          uv.setXY(v, (edge - centre + HALF) / (HALF * 2), s / ROAD_TEXTURE.length);
          col.setXYZ(v, c.r, c.g, c.b);
          v++;
        }
      }
    }
    pos.needsUpdate = uv.needsUpdate = col.needsUpdate = true;
    this.road.computeVertexNormals();
    this.road.computeBoundingSphere();

    const gp = this.ground.attributes.position as BufferAttribute;
    const gc = this.ground.attributes.color as BufferAttribute;
    v = 0;
    for (let i = 0; i < STRIPS.length - 1; i++) {
      const near = STRIPS[i]!;
      const far = STRIPS[i + 1]!;
      const middle = (near + far) / 2;
      const block = Math.floor(index / 2);
      const base = Math.abs(middle) < FLAT ? paint.verge[index & 1]! : paint.fields[Math.floor(hash(block, i) * paint.fields.length)]!;
      for (let r = 0; r <= GROUND_ROWS; r++) {
        const s = s0 + (r / GROUND_ROWS) * SEGMENT;
        const wet = land.isWater(s, middle);
        c.copy(wet ? paint.water[(index + i) & 1]! : base);
        for (const edge of [near, far]) {
          // Each strip has corners of its own, so a bank can drop straight down to the water.
          frame.point(s, edge, land.height(s, wet || Math.abs(edge) === BANK || Math.abs(edge) === SHORE || Math.abs(edge) === FAR_BANK ? edge + Math.sign(middle - edge) * 0.01 : edge), p);
          gp.setXYZ(v, p.x, p.y, p.z);
          gc.setXYZ(v, c.r, c.g, c.b);
          v++;
        }
      }
    }
    gp.needsUpdate = gc.needsUpdate = true;
    this.ground.computeVertexNormals();
    this.ground.computeBoundingSphere();
  }

  dispose() {
    this.road.dispose();
    this.ground.dispose();
  }
}

function grid(strips: number, columns: number, rows: number, uv: boolean): BufferGeometry {
  const vertices = strips * columns * (rows + 1);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(vertices * 3), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(vertices * 3), 3));
  if (uv) g.setAttribute("uv", new BufferAttribute(new Float32Array(vertices * 2), 2));
  const index: number[] = [];
  for (let k = 0; k < strips; k++) {
    for (let r = 0; r < rows; r++) {
      const a = k * columns * (rows + 1) + r * columns;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  g.setIndex(index);
  return g;
}

/** Road and land. A fixed ring of segments is recycled ahead of the auto, nothing is created mid-run. */
export class RoadSystem {
  readonly group = new Group();
  private readonly texture;
  private readonly roadMaterial;
  private readonly groundMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.4 });
  private readonly segments: Segment[];
  private readonly paint: Paint;

  constructor(private readonly course: Course, private readonly frame: RoadFrame, private readonly land: Land) {
    const { road, ground, water, weather } = land.look;
    this.texture = roadTexture(road, course.seed);
    // Wet tarmac shines a little.
    this.roadMaterial = new MeshStandardMaterial({ map: this.texture, vertexColors: true, roughness: weather === "rain" ? 0.42 : 0.92, envMapIntensity: weather === "rain" ? 0.7 : 0.4 });
    const [a, b] = WATER[water?.kind ?? "river"];
    this.paint = { fields: ground.fields.map((f) => new Color(f)), verge: [new Color(ground.verge[0]), new Color(ground.verge[1])], asphalt: new Color(road.tint), water: [new Color(a), new Color(b)] };
    this.segments = Array.from({ length: SEGMENTS }, () => new Segment(this.roadMaterial, this.groundMaterial));
    this.segments.forEach((s) => this.group.add(s.group));
    this.update(0);
  }

  update(s: number) {
    const first = Math.floor(s / SEGMENT) - 1;
    for (let index = first; index < first + SEGMENTS; index++) {
      const segment = this.segments[((index % SEGMENTS) + SEGMENTS) % SEGMENTS]!;
      if (segment.index !== index) segment.build(index, this.course, this.frame, this.land, this.paint);
    }
  }

  dispose() {
    this.segments.forEach((s) => s.dispose());
    this.roadMaterial.dispose();
    this.groundMaterial.dispose();
    this.texture.dispose();
  }
}
