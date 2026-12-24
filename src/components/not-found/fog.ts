/** Fog on a windscreen, in plain canvas. Nothing runs unless someone is wiping, or a drop is on its way down. */
export type Fog = { sweep: (arm: HTMLElement) => Promise<void>; stop: () => void };

type Point = { x: number; y: number };
type Drop = Point & { end: number; width: number };

/** 404, the way a finger would write it: strokes in a box 100 high. */
const digits = [
  [[[34, 0], [2, 62], [62, 60]], [[44, 32], [42, 100]]],
  [[[122, 2], [100, 10], [89, 48], [98, 88], [122, 99], [146, 88], [154, 48], [142, 8], [116, 3]]],
  [[[212, 0], [180, 64], [240, 60]], [[222, 34], [218, 100]]],
];

export function startFog(canvas: HTMLCanvasElement, picture: HTMLImageElement | null): Fog {
  const ctx = canvas.getContext("2d")!;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const listeners = new AbortController();
  const last = new Map<number, Point>();
  let drops: Drop[] = [];
  let falling = 0;
  let sweeping = 0;
  let width = 0;
  let height = 0;

  const root = getComputedStyle(document.documentElement);
  const colour = (name: string) => root.getPropertyValue(`--color-${name}`);

  /** Lay the fog down again: the view behind it, blurred, under a layer of breath. */
  function breathe() {
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineCap = ctx.lineJoin = "round";
    drops = [];

    // Shrinking the view to a few pixels and stretching it back is a blur that every browser has.
    let from = view();
    for (const across of [96, 320]) from = resized(from, across, (across * height) / width);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(from, 0, 0, width, height);
    ctx.fillStyle = colour("white");
    ctx.globalAlpha = 0.62;
    ctx.fillRect(0, 0, width, height);

    // Condensation: a few thousand beads, some catching the light and some dark.
    for (let i = (width * height) / 90; i > 0; i--) {
      ctx.globalAlpha = 0.1 + Math.random() * 0.25;
      ctx.fillStyle = i % 3 < 1 ? colour("cobalt-deep") : colour("white");
      if (i % 3 < 1) ctx.globalAlpha *= 0.3;
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, 0.4 + Math.random() ** 4 * 2.6, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    write();
  }

  /** The scene behind the glass, forty pixels wide. */
  function view() {
    const small = document.createElement("canvas");
    small.width = 40;
    small.height = Math.max(1, Math.round((40 * height) / width));
    const paint = small.getContext("2d")!;
    const glass = canvas.getBoundingClientRect();
    const unit = 40 / glass.width;
    paint.fillStyle = colour("mint");
    paint.fillRect(0, 0, small.width, small.height);
    paint.fillStyle = colour("sky");
    for (let y = 0; y < small.height; y += 5) for (let x = y % 10; x < 40; x += 10) paint.fillRect(x, y, 5, 5);
    const road = canvas.parentElement!.querySelector("[data-road]")?.getBoundingClientRect();
    if (road) {
      const top = (road.top - glass.top) * unit;
      paint.fillStyle = colour("cobalt");
      paint.beginPath();
      paint.moveTo(20, top);
      paint.lineTo(40, small.height);
      paint.lineTo(0, small.height);
      paint.fill();
    }
    if (picture?.complete && picture.naturalWidth) {
      const box = picture.getBoundingClientRect();
      paint.drawImage(picture, (box.left - glass.left) * unit, (box.top - glass.top) * unit, box.width * unit, box.height * unit);
    }
    return small;
  }

  function wipe(points: Point[], thickness: number) {
    ctx.globalCompositeOperation = "destination-out";
    // A soft edge, then the clear middle.
    for (const [alpha, share] of [[0.25, 1.25], [1, 1]]) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = thickness * share;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i++) {
        ctx.quadraticCurveTo(points[i].x, points[i].y, (points[i].x + points[i + 1].x) / 2, (points[i].y + points[i + 1].y) / 2);
      }
      ctx.lineTo(points.at(-1)!.x, points.at(-1)!.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function write() {
    // Beside the auto when there is room, above it when there is not.
    const beside = width > height * 1.7;
    const size = Math.min((width * (beside ? 0.24 : 0.7)) / 242, (height * (beside ? 0.34 : 0.24)) / 100);
    const left = (width * (beside ? 0.36 : 1) - 242 * size) / 2;
    const top = height * (beside ? 0.24 : 0.07);
    const at = ([x, y]: number[]) => ({ x: left + x * size, y: top + y * size });
    for (const strokes of digits) for (const stroke of strokes) wipe(stroke.map(at), 15 * size);
    for (const [x, y, length] of [[42, 100, 34], [122, 99, 20], [218, 100, 46]]) {
      const foot = at([x, y]);
      wipe([foot, { x: foot.x, y: foot.y + length * size }], 3.4 * size);
    }
  }

  /** Water pushed aside runs down from the finger. */
  function drip({ x, y }: Point) {
    if (calm || drops.length > 24) return;
    drops.push({ x, y, end: y + 30 + Math.random() * 90, width: 2.5 + Math.random() * 3 });
    if (!falling) falling = requestAnimationFrame(fall);
  }

  function fall() {
    for (const drop of drops) {
      const y = drop.y + Math.max(0.6, (drop.end - drop.y) * 0.07);
      wipe([drop, { x: drop.x, y }], drop.width);
      drop.y = y;
    }
    drops = drops.filter((drop) => drop.y < drop.end - 1);
    falling = drops.length ? requestAnimationFrame(fall) : 0;
  }

  const here = (event: PointerEvent) => ({ x: event.offsetX, y: event.offsetY });
  const on = (type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel" | "pointerleave", act: (event: PointerEvent) => void) =>
    canvas.addEventListener(type, act, { signal: listeners.signal });

  on("pointerdown", (event) => {
    last.set(event.pointerId, here(event));
    wipe([here(event), here(event)], 44);
  });
  // A mouse wipes as it passes. A finger has to touch.
  on("pointermove", (event) => {
    const to = here(event);
    const from = last.get(event.pointerId);
    if (from) {
      wipe([from, to], 44);
      if (Math.random() < 0.07) drip({ x: to.x + (Math.random() - 0.5) * 34, y: to.y + 16 });
    }
    last.set(event.pointerId, to);
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"] as const) on(type, (event) => last.delete(event.pointerId));

  const resize = new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (width && height) breathe();
  });
  resize.observe(canvas);
  // The blur needs the auto in it. If someone has started wiping by then, leave their work alone.
  if (picture && !picture.complete) {
    picture.addEventListener("load", () => { if (!last.size && width) breathe(); }, { once: true, signal: listeners.signal });
  }

  /** One pass of the wiper, there and back. The arm rests pointing left. */
  function sweep(arm: HTMLElement) {
    const reach = arm.offsetWidth;
    const pivot = arm.offsetTop + arm.offsetHeight / 2;
    const clear = (angle: number) => {
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.moveTo(width / 2, pivot);
      ctx.arc(width / 2, pivot, reach, Math.PI, Math.PI + angle);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    };
    cancelAnimationFrame(sweeping);
    if (calm) {
      clear(Math.PI);
      return Promise.resolve();
    }
    return new Promise<void>((done) => {
      const began = performance.now();
      const step = (now: number) => {
        const t = Math.min(Math.max((now - began) / 1300, 0), 1);
        const angle = (Math.PI * (1 - Math.cos(t * 2 * Math.PI))) / 2;
        arm.style.transform = t < 1 ? `rotate(${angle}rad)` : "";
        if (t < 0.5) clear(angle);
        else clear(Math.PI);
        if (t < 1) sweeping = requestAnimationFrame(step);
        else done();
      };
      sweeping = requestAnimationFrame(step);
    });
  }

  return {
    sweep,
    stop() {
      listeners.abort();
      resize.disconnect();
      cancelAnimationFrame(falling);
      cancelAnimationFrame(sweeping);
    },
  };
}

function resized(source: HTMLCanvasElement, width: number, height: number) {
  const target = document.createElement("canvas");
  target.width = width;
  target.height = Math.max(1, Math.round(height));
  const ctx = target.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, target.width, target.height);
  return target;
}
