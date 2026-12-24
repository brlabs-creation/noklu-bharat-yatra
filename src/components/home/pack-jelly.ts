/**
 * The pouch as a column of jelly: a chain of nodes from the base (fixed) to the shoulder, each tugging on its
 * neighbours, so a press travels up and down the pouch instead of scaling it all at once. The photo is redrawn on a
 * canvas in thin rows only while that chain is moving. At rest the canvas is hidden and the untouched photo shows.
 */
const NODES = 20;
/** Where the soft part stops, as a share of the photo's height from the top. The cap above it is hard plastic. */
const SHOULDER = 0.16;
const STEP = 1 / 960;

/** Accelerations per unit. Sideways is slow and loose, up and down is quicker. */
const STIFF = { x: 78_000, y: 185_000 };
const RIPPLE_LOSS = 130;
const LOSS = 5;
/** How hard the finger pulls towards its target, and how much the hand steadies the jelly while it is there. */
const FINGER = 3_600;
const GRIP = 60;

/** Canvas room around the photo, in photo widths and heights. The matching box is `.pack-canvas` in pack.css. */
const ROOM = { side: 0.45, top: 0.16 };

type Finger = { node: number; lean: number };

export function createJelly(canvas: HTMLCanvasElement, photo: HTMLImageElement) {
  const ctx = canvas.getContext("2d");
  /** The photo at the size it is drawn. Browsers disagree on source coordinates for a `srcset` image, not for a canvas. */
  const sheet = document.createElement("canvas");
  // Displacements and speeds, in photo heights. Index 0 is the base and never moves.
  const x = new Float64Array(NODES + 1);
  const y = new Float64Array(NODES + 1);
  const vx = new Float64Array(NODES + 1);
  const vy = new Float64Array(NODES + 1);
  let finger: Finger | null = null;
  let frame = 0;
  let last = 0;

  function spring(d: Float64Array, v: Float64Array, stiff: number, target: number) {
    for (let i = 1; i <= NODES; i++) {
      const up = Math.min(i + 1, NODES);
      let force = stiff * (d[up] - 2 * d[i] + d[i - 1]) + RIPPLE_LOSS * (v[up] - 2 * v[i] + v[i - 1]) - LOSS * v[i];
      if (finger) force += Math.exp(-(((i - finger.node) / 5) ** 2)) * (FINGER * (target - d[i]) - GRIP * v[i]);
      v[i] += force * STEP;
    }
    for (let i = 1; i <= NODES; i++) d[i] += v[i] * STEP;
  }

  function draw() {
    if (!ctx) return;
    const { width, height } = canvas;
    const w = width / (1 + 2 * ROOM.side);
    const h = height / (1 + ROOM.top);
    const soft = 1 - SHOULDER;
    const tilt = ((x[NODES] - x[NODES - 4]) / 4) * (NODES / soft);
    /** How much the jelly is pressed together at a node, averaged over its neighbours so the outline stays smooth. */
    const squash = (i: number) => {
      const from = Math.max(0, i - 2);
      const to = Math.min(NODES, i + 2);
      return ((y[from] - y[to]) / (to - from)) * (NODES / soft);
    };
    /** Where a row of the photo lands. `row` runs from 0 at the top to 1 at the base. */
    const place = (row: number) => {
      if (row < SHOULDER) return { dx: x[NODES] + tilt * (SHOULDER - row), dy: y[NODES], wide: 1 };
      const at = ((1 - row) / soft) * NODES;
      const i = Math.min(NODES - 1, Math.floor(at));
      const mix = at - i;
      const pressed = squash(i) + (squash(i + 1) - squash(i)) * mix;
      // What a row loses in height it gains in width. The sealed edge under the cap holds its shape, and the foot nearly does.
      const give = Math.min(1, (NODES - at) / 6, 0.4 + at / 8);
      return { dx: x[i] + (x[i + 1] - x[i]) * mix, dy: y[i] + (y[i + 1] - y[i]) * mix, wide: 1 + (1 / (1 - pressed) - 1) * give };
    };

    ctx.clearRect(0, 0, width, height);
    const rows = Math.min(300, Math.ceil(h / 2));
    let top = place(0);
    for (let n = 0; n < rows; n++) {
      const row = n / rows;
      const bottom = place((n + 1) / rows);
      const from = (ROOM.top + row - top.dy) * h;
      const to = (ROOM.top + (n + 1) / rows - bottom.dy) * h;
      const wide = top.wide * w;
      // One pixel of overlap hides the seam. The next row paints over it.
      const lap = n === rows - 1 ? 0 : 1;
      ctx.drawImage(
        sheet,
        0, row * sheet.height, sheet.width, sheet.height / rows,
        (width - wide) / 2 + top.dx * h, from, wide, to - from + lap,
      );
      top = bottom;
    }
  }

  function tick(now: number) {
    const steps = Math.min(32, Math.max(1, Math.round((now - last) / 1000 / STEP)));
    last = now;
    for (let n = 0; n < steps; n++) {
      spring(x, vx, STIFF.x, finger ? finger.lean * 0.19 : 0);
      spring(y, vy, STIFF.y, -0.19);
    }
    const still = (values: Float64Array, limit: number) => values.every((value) => Math.abs(value) < limit);
    if (!finger && still(x, 0.0008) && still(y, 0.0008) && still(vx, 0.02) && still(vy, 0.02)) return stop();
    draw();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.hidden = true;
    for (const values of [x, y, vx, vy]) values.fill(0);
  }

  /** A shove down and to one side, strongest at the shoulder. */
  function shove(lean: number, strength: number) {
    if (!photo.complete || !photo.naturalWidth || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    for (let i = 1; i <= NODES; i++) {
      vy[i] -= (strength * 2.6 * i) / NODES;
      vx[i] += (strength * 1.5 * lean * i) / NODES;
    }
    if (!frame) {
      const density = Math.min(devicePixelRatio, 2);
      sheet.width = photo.offsetWidth * density;
      sheet.height = photo.offsetHeight * density;
      sheet.getContext("2d")?.drawImage(photo, 0, 0, sheet.width, sheet.height);
      canvas.width = sheet.width * (1 + 2 * ROOM.side);
      canvas.height = sheet.height * (1 + ROOM.top);
      canvas.hidden = false;
      last = performance.now();
      draw();
      frame = requestAnimationFrame(tick);
    }
    return true;
  }

  return {
    /** Both from 0 to 1 across the photo, `down` from its top. */
    press(across: number, down: number) {
      const lean = across * 2 - 1;
      // Pressing near the foot still has to squash something.
      const node = Math.max(NODES * 0.55, Math.min(NODES, ((1 - down) / (1 - SHOULDER)) * NODES));
      if (shove(lean, 0.22)) finger = { node, lean };
    },
    drag(across: number) {
      if (finger) finger.lean = Math.max(-1.2, Math.min(1.2, across * 2 - 1));
    },
    release() {
      finger = null;
    },
    /** The same wobble for people who used the keyboard or another button. */
    poke() {
      shove(0.5, 0.6);
    },
    stop,
  };
}
