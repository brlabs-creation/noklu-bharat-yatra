// Turns supplied art into web-ready files. Run it only when the source art changes: npm run assets
// The logo SVG is not rebuilt here. It was traced once from assets-source/noklu-logo-artwork.jpg.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const name = "NoKlu_Bharat_Yatra_COMPLETE_Production_Bundle";
const bundle = path.join(root, name, name);
const core = path.join(bundle, "01_APPROVED_DIRECTION_AND_CORE_ASSETS");
const references = path.join(bundle, "03_USER_SUPPLIED_BRAND_REFERENCES");
const out = (...parts) => {
  const file = path.join(root, "public", "assets", ...parts);
  mkdirSync(path.dirname(file), { recursive: true });
  return file;
};

if (!existsSync(bundle)) {
  console.error(`Creative bundle not found at ${bundle}. It is kept out of git; copy it back in to rebuild assets.`);
  process.exit(1);
}

await Promise.all([auto(), stickers(), realAuto(), paint(), packshots()]);
checker();
console.log("Assets written to public/assets");

/** Auto cut-out with the AI lettering painted out, so the real logo can sit on it as its own layer. */
async function auto() {
  const { data, info } = await read(path.join(core, "noklu-auto-concept-cutout.png"), 4);
  heal(data, info.width, { x0: 742, y0: 72, x1: 1032, y1: 181 }, (r, g, b) => g > 120 && b > 120, 5, 34);
  heal(data, info.width, { x0: 704, y0: 540, x1: 724, y1: 563 }, (r, g, b) => Math.max(r, g, b) > 62, 3, 8);
  await sharp(data, { raw: info })
    .trim({ threshold: 1 })
    .webp({ quality: 88, alphaQuality: 100 })
    .toFile(out("auto", "noklu-auto.webp"));
}

/** Replaces marked pixels with a smooth blend of what surrounds them, plus a little print grain. */
function heal(data, width, { x0, y0, x1, y1 }, isMark, grow, grain) {
  const marked = new Set();
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      if (!isMark(data[i], data[i + 1], data[i + 2])) continue;
      for (let v = -grow; v <= grow; v++) {
        for (let u = -grow; u <= grow; u++) if (u * u + v * v <= grow * grow) marked.add((y + v) * width + x + u);
      }
    }
  }
  const pixels = [...marked].sort((a, b) => a - b);
  const field = new Float32Array(data.length / 4);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < field.length; i++) field[i] = data[i * 4 + c];
    for (const i of pixels) field[i] = data[(y0 * width + x0) * 4 + c];
    for (let pass = 0; pass < 2500; pass++) {
      for (const i of pixels) field[i] += 1.8 * ((field[i - 1] + field[i + 1] + field[i - width] + field[i + width]) / 4 - field[i]);
    }
    for (const i of pixels) data[i * 4 + c] = Math.max(0, Math.min(255, field[i]));
  }
  for (const i of pixels) {
    const noise = (Math.random() - 0.5) * grain;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.max(0, Math.min(255, data[i * 4 + c] + noise));
  }
}

/** The sheet's checkerboard is painted in. It is neutral grey and the die-cut edges are warm, so flood the greys away. */
async function stickers() {
  const seeds = {
    chai: [190, 200], signboard: [550, 200], hibiscus: [920, 200], bells: [1280, 200],
    camera: [190, 550], suitcase: [570, 560], milestone: [910, 560], ticket: [1250, 550],
    palm: [200, 850], signpost: [570, 880], bolt: [930, 850], "nimbu-mirchi": [1260, 870],
  };
  const { data, info } = await read(path.join(core, "roadside-sticker-sheet-reference.png"), 3);
  const { width, height } = info;
  const size = width * height;

  const flood = (start, open) => {
    const seen = new Uint8Array(size);
    const stack = [...start];
    while (stack.length) {
      const i = stack.pop();
      if (seen[i] || !open(i)) continue;
      seen[i] = 1;
      const x = i % width;
      if (x) stack.push(i - 1);
      if (x < width - 1) stack.push(i + 1);
      if (i >= width) stack.push(i - width);
      if (i < size - width) stack.push(i + width);
    }
    return seen;
  };
  const blur = (mask, sigma) =>
    sharp(mask, { raw: { width, height, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer();

  const border = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) border.push(y * width, y * width + width - 1);

  const board = flood(border, (i) => {
    const [r, g, b] = data.subarray(i * 3, i * 3 + 3);
    const low = Math.min(r, g, b);
    return low > 120 && r - b < 7 && Math.max(r, g, b) - low < 16;
  });
  const smooth = await blur(Buffer.from(board.map((v) => (v ? 0 : 255))), 3);
  const outside = flood([0], (i) => smooth[i] <= 128);

  await Promise.all(
    Object.entries(seeds).map(async ([sticker, [x, y]]) => {
      const mine = flood([y * width + x], (i) => !outside[i]);
      const box = { x0: width, y0: height, x1: 0, y1: 0 };
      mine.forEach((v, i) => {
        if (!v) return;
        box.x0 = Math.min(box.x0, i % width);
        box.x1 = Math.max(box.x1, i % width);
        box.y0 = Math.min(box.y0, Math.floor(i / width));
        box.y1 = Math.max(box.y1, Math.floor(i / width));
      });
      const soft = await blur(Buffer.from(mine.map((v) => (v ? 255 : 0))), 1.6);
      const alpha = soft.map((v) => Math.max(0, Math.min(255, (v - 150) * 4)));
      const cut = await sharp(data, { raw: info }).joinChannel(alpha, { raw: { width, height, channels: 1 } }).png().toBuffer();
      await sharp(cut)
        .extract({ left: box.x0, top: box.y0, width: box.x1 - box.x0 + 1, height: box.y1 - box.y0 + 1 })
        .webp({ quality: 88, alphaQuality: 100 })
        .toFile(out("stickers", `${sticker}.webp`));
    }),
  );
}

/**
 * The real auto from behind, cut out of the client's photo.
 * The photo is a video still with a play button on it. The button hid the feet of the painted "o" and "k"
 * and a corner of the window; those are redrawn from the letters around them. Nothing else is repainted.
 */
async function realAuto() {
  const zoom = 3;
  const [width, height] = [720 * zoom, 1256 * zoom];
  const draw = (shapes) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${shapes}</svg>`);
  const atButton = `transform="scale(${zoom / 4}) translate(680 1880)"`;

  const patch = draw(`<g ${atButton}>
    <rect x="480" y="400" width="600" height="520" fill="#a59aa3"/>
    <path d="M400 660L812 882 1200 650z" fill="#625b61"/>
    <path d="M400 672L812 890" stroke="#c8bdc2" stroke-width="5"/>
    <g stroke="#3a2725" stroke-width="11" stroke-linejoin="round">
      <path d="M690 420V600Q690 706 760 706 836 706 838 640L842 540Q880 640 930 676 980 706 1022 680 1050 650 1030 610L930 440 690 380z" fill="#aa9f98"/>
      <path d="M560 300Q690 300 690 470 690 706 560 706 400 706 390 560V400z" fill="#a59a95"/>
    </g></g>`);
  const button = draw(`<g ${atButton}><path d="M606 474L980 660V682L618 872H606z" fill="#fff" stroke="#fff" stroke-width="66" stroke-linejoin="round"/></g>`);
  const outline = [
    [430, 390], [330, 393], [240, 407], [152, 437], [103, 472], [78, 517], [77, 545], [92, 580], [103, 620], [104, 660], [98, 705],
    [84, 745], [73, 775], [73, 800], [74, 870], [71, 960], [70, 1025], [77, 1055], [92, 1087], [110, 1109], [152, 1124], [280, 1130],
    [450, 1130], [600, 1118], [662, 1102], [684, 1072], [690, 1045], [688, 960], [687, 870], [688, 800], [689, 762], [671, 718],
    [656, 680], [652, 640], [659, 580], [669, 528], [665, 500], [648, 464], [622, 430], [585, 408], [510, 393],
  ];

  const patchPixels = await sharp(patch).blur(2.2).png().toBuffer();
  const photo = await sharp(path.join(references, "real-noklu-auto-rear.webp"))
    .resize({ width, kernel: "cubic" })
    .removeAlpha()
    .composite([{ input: await withAlpha(patchPixels, await mask(button, 5), width, height) }])
    .removeAlpha()
    .raw()
    .toBuffer();

  // Even out the garage light: lift the dark left side, hold back the lamp on the right.
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [px, py] = [x / zoom, y / zoom];
      let gain = 1.72 - 0.72 * ease((px - 90) / 560);
      if (py < 560 && px > 520) gain -= 0.25 * ease((px - 520) / 130) * ease((560 - py) / 120);
      grade(photo, (y * width + x) * 3, gain, 1.18);
    }
  }
  const cut = await withAlpha(
    await sharp(photo, { raw: { width, height, channels: 3 } }).sharpen({ sigma: 2.2, m1: 0.4, m2: 1.4 }).png().toBuffer(),
    await mask(draw(`<path transform="scale(${zoom})" d="${loop(outline)}" fill="#fff"/>`), 1.6),
    width,
    height,
  );
  await sharp(cut)
    .extract({ left: 66 * zoom, top: 384 * zoom, width: 628 * zoom, height: 750 * zoom })
    .resize({ width: 1256 })
    .webp({ quality: 84, alphaQuality: 90 })
    .toFile(out("auto", "real-auto-rear.webp"));
}

/** The painted side, headlight and mudguard, from the client's front photo. Cropped below its play button. */
async function paint() {
  const [width, height] = [1120, 800];
  const photo = await sharp(path.join(references, "real-noklu-auto-front.webp"))
    .extract({ left: 100, top: 472, width: 560, height: 400 })
    .resize({ width, kernel: "cubic" })
    .removeAlpha()
    .raw()
    .toBuffer();
  for (let i = 0; i < photo.length; i += 3) grade(photo, i, 1.16, 1.12);
  await sharp(photo, { raw: { width, height, channels: 3 } })
    .sharpen({ sigma: 1.6, m1: 0.3, m2: 1.2 })
    .webp({ quality: 82 })
    .toFile(out("auto", "real-auto-paint.webp"));
}

/**
 * The three client packshots, cut out of their cream studio background. The pack itself is not touched.
 * The cream is always redder than it is blue, so the pouch edge can be found row by row and column by column.
 * The white cap is too close to the cream for that, so it is traced by hand.
 */
async function packshots() {
  const packs = {
    "pulp-fiction": {
      seam: 268,
      cap: "M487 122Q489 110 505 106 550 100 595 106 611 109 613 120L616 190Q626 198 626 214L625 238Q615 243 593 243L594 257Q628 259 628 275H476Q474 261 510 258V243Q478 242 476 236L475 216Q475 200 485 190z",
    },
    "electric-currant": {
      seam: 288,
      cap: "M496 128Q497 116 517 112 558 106 599 112 618 115 621 127L625 200Q633 206 634 215V240Q630 246 610 247V262Q640 266 640 280V295H478V280Q479 266 507 262V247Q486 246 484 240V215Q485 206 493 200z",
    },
    "cheeky-lychee": {
      seam: 295,
      cap: "M498 147Q500 138 517 135 558 129 604 135 620 138 622 147L626 217Q635 222 635 235V250Q634 257 617 258L618 273Q643 276 644 285V300H475V285Q476 276 502 273L503 258Q487 257 485 250V235Q486 222 494 217z",
    },
  };
  await Promise.all(
    Object.entries(packs).map(async ([id, { seam, cap }]) => {
      const { data, info } = await read(path.join(root, "assets-source", `packshot-${id}.webp`), 3);
      const { width, height } = info;
      const isPack = (x, y) => {
        const [r, g, b] = data.subarray((y * width + x) * 3, (y * width + x) * 3 + 3);
        return Math.max(r, g, b) > 45 && (b > g * 0.985 || g < r * 0.6 || b < r * 0.5);
      };
      /** First run of five pack pixels, walking from `from` towards `to`. */
      const edge = (from, to, hit) => {
        const step = Math.sign(to - from);
        for (let i = from, run = 0; i !== to; i += step) {
          run = hit(i) ? run + 1 : 0;
          if (run === 5) return i - 4 * step;
        }
        return to;
      };
      /** Median to drop stray pixels, then a moving average to take the steps out. */
      const around = (line, i) => line.slice(Math.max(0, i - 4), i + 5);
      const smooth = (line) => {
        const steady = line.map((_, i) => around(line, i).sort((a, b) => a - b)[Math.min(4, i)]);
        return steady.map((_, i) => around(steady, i).reduce((sum, v) => sum + v, 0) / around(steady, i).length);
      };
      const middle = width >> 1;
      const rows = Array.from({ length: height }, (_, y) => y);
      const columns = Array.from({ length: width }, (_, x) => x);
      const left = smooth(rows.map((y) => edge(0, middle, (x) => isPack(x, y))));
      const right = smooth(rows.map((y) => edge(width - 1, middle, (x) => isPack(x, y))));
      const top = smooth(columns.map((x) => (x > 465 && x < 650 ? seam : edge(seam - 30, height - 1, (y) => isPack(x, y)))));
      const bottom = smooth(columns.map((x) => edge(height - 1, seam, (y) => isPack(x, y))));

      const shape = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="${cap}" fill="#fff"/></svg>`))
        .flatten({ background: "#000" }).extractChannel(0).raw().toBuffer();
      for (let y = seam - 30; y < height; y++) {
        for (let x = Math.floor(left[y]); x < right[y]; x++) {
          const inside = Math.min(x - left[y], right[y] - x, y - top[x], bottom[x] - y) - 1.5;
          shape[y * width + x] = Math.max(shape[y * width + x], 255 * Math.max(0, Math.min(1, inside)));
        }
      }
      const alpha = await sharp(shape, { raw: { width, height, channels: 1 } }).blur(0.6).extractChannel(0).raw().toBuffer();
      const [x0, y0] = [Math.floor(Math.min(...left.slice(seam))) - 4, Math.floor(Number(cap.match(/\d+ (\d+)/)[1]) - 24)];
      await sharp(await withAlpha(data, alpha, width, height))
        .extract({ left: x0, top: y0, width: Math.ceil(Math.max(...right.slice(seam))) + 4 - x0, height: Math.ceil(Math.max(...bottom.slice(300, 800))) + 4 - y0 })
        .webp({ quality: 88, alphaQuality: 95 })
        .toFile(out("products", `${id}.webp`));
    }),
  );
}

/** White shape on black, as a one-channel alpha mask. */
function mask(shape, softness) {
  return sharp(shape).flatten({ background: "#000" }).blur(softness).toColourspace("b-w").raw().toBuffer();
}

async function withAlpha(image, alpha, width, height) {
  const raw = image.length === width * height * 3;
  const data = raw ? image : await sharp(image).removeAlpha().raw().toBuffer();
  return sharp(data, { raw: { width, height, channels: 3 } }).joinChannel(alpha, { raw: { width, height, channels: 1 } }).png().toBuffer();
}

/** Exposure and saturation for one pixel, with a gentle contrast curve. */
function grade(data, i, gain, saturation) {
  const light = (0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) * gain;
  for (let c = 0; c < 3; c++) {
    const value = Math.max(0, Math.min(1, (light + (data[i + c] * gain - light) * saturation) / 255)) ** 0.93;
    data[i + c] = Math.round(255 * Math.max(0, Math.min(1, value + 0.08 * Math.sin((value - 0.5) * Math.PI))));
  }
}

/** Smooth closed path through a list of points. */
function loop(points) {
  const n = points.length;
  const curves = points.map((b, i) => {
    const [a, c, e] = [points[(i - 1 + n) % n], points[(i + 1) % n], points[(i + 2) % n]];
    const near = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const far = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    return `C${near} ${far} ${c}`;
  });
  return `M${points[0]}${curves.join("")}z`;
}

/** The bulging checker from the logo artwork, redrawn wide. Rows follow a barrel: y = R sin(latitude). */
function checker() {
  const [mint, sky, gap] = ["#7bea9d", "#8ecef2", "#70d790"];
  const width = 1920;
  const height = 1200;
  const radius = 660;
  const step = Math.PI / 8;
  const column = 212;
  const at = (col, row) => {
    const lat = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, row * step));
    return [width / 2 + col * column * (0.62 + 0.38 * Math.cos(lat)), height / 2 + radius * Math.sin(lat)];
  };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const show = (p) => p.map((v) => Math.round(v)).join(" ");

  const tiles = { [mint]: "", [sky]: "" };
  for (let row = -4; row < 4; row++) {
    for (let col = -8; col < 8; col++) {
      const corners = [at(col, row), at(col + 1, row), at(col + 1, row + 1), at(col, row + 1)];
      const xs = corners.map((p) => p[0]);
      if (Math.max(...xs) < 0 || Math.min(...xs) > width) continue;
      const round = 0.24;
      let d = "";
      corners.forEach((corner, i) => {
        const before = corners[(i + 3) % 4];
        const after = corners[(i + 1) % 4];
        d += `${i ? "L" : "M"}${show(mix(corner, before, round))}Q${show(corner)} ${show(mix(corner, after, round))}`;
      });
      tiles[(row + col) % 2 ? sky : mint] += `${d}Z`;
    }
  }
  const paths = Object.entries(tiles).map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join("");
  writeFileSync(
    out("backgrounds", "noklu-checker.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice"><path fill="${gap}" d="M0 0h${width}v${height}H0z"/>${paths}</svg>\n`,
  );
}

async function read(file, channels) {
  const image = sharp(file);
  const { data, info } = await (channels === 4 ? image.ensureAlpha() : image.removeAlpha()).raw().toBuffer({ resolveWithObject: true });
  return { data, info: { width: info.width, height: info.height, channels } };
}
