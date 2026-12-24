import rear from "../../../public/assets/auto/real-auto-rear.webp";
import { graphemes, langOf } from "./dare-rules";
import { brushes, chain } from "./plate";

const width = 1080;
const height = 1920;

/** The auto and the plate as a 1080 by 1920 picture, drawn in the browser. Gives back a PNG data URL. */
export async function drawStoryCard(text: string, picked: boolean) {
  const css = getComputedStyle(document.documentElement);
  const colour = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  const [display, body] = ["--font-modak", "--font-anek"].map((name) => css.getPropertyValue(name).trim());

  const [auto, checker, logo] = await Promise.all([
    loadImage(rear.src),
    loadSvg("/assets/backgrounds/noklu-checker.svg", width, 1320),
    loadSvg("/assets/brand/noklu-logo-cream.svg", 830, 296),
    document.fonts.load(`80px ${display}`, text),
    document.fonts.load(`700 80px ${body}`),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const fill = (name: string) => (ctx.fillStyle = colour(name));

  ctx.drawImage(checker, 0, 0, width, 1320);
  fill("cobalt");
  ctx.fill(new Path2D(`M0 1130L540 660L1080 1130V${height}H0z`));

  // The auto keeps clear of the strips where a story app puts its own buttons.
  const car = { x: 110, y: 190, w: 860, h: (860 * rear.height) / rear.width };
  const bumper = car.y + car.h;
  fill("cobalt-deep");
  ctx.beginPath();
  ctx.ellipse(540, bumper + 24, 425, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  fill("ink");
  ctx.beginPath();
  ctx.roundRect(190, bumper - 60, 130, 106, [0, 0, 34, 34]);
  ctx.roundRect(760, bumper - 60, 130, 106, [0, 0, 34, 34]);
  ctx.fill();
  ctx.drawImage(auto, car.x, car.y, car.w, car.h);

  const plate = { x: 100, y: bumper + 72, w: 880, h: 880 / 2.3 };
  for (const x of [214, 822]) {
    ctx.save();
    ctx.translate(x, bumper - 24);
    ctx.scale(2.2, 1.8);
    ctx.strokeStyle = colour("white");
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.stroke(new Path2D(chain));
    ctx.restore();
  }
  fill(picked ? "pulp" : "white");
  ctx.beginPath();
  ctx.roundRect(plate.x, plate.y, plate.w, plate.h, 36);
  ctx.fill();

  const leading = langOf(text) ? 1.22 : 1.02;
  const { lines, size } = layOut(ctx, text, display, plate.w * 0.89, plate.h * 0.8, leading);
  fill(picked ? "pulp-deep" : "cobalt");
  ctx.textAlign = "center";
  ctx.font = `${size}px ${display}`;
  // Centred on the paint itself, first letter tops to last letter tails, a touch low to clear the bolts.
  const up = ctx.measureText(lines[0]).actualBoundingBoxAscent;
  const down = ctx.measureText(lines.at(-1)!).actualBoundingBoxDescent;
  const first = plate.y + plate.h / 2 + 8 + (up - down - (lines.length - 1) * size * leading) / 2;
  lines.forEach((line, i) => ctx.fillText(line, 540, first + i * size * leading));

  ctx.beginPath();
  for (const x of [236, 844]) ctx.arc(x, plate.y + 26, 9, 0, Math.PI * 2);
  ctx.fill();

  fill("white");
  ctx.font = `700 44px ${body}`;
  ctx.fillText(picked ? "The Bharat Yatra crew picked my dare" : "My dare for the Bharat Yatra crew", 540, plate.y + plate.h + 82);
  ctx.drawImage(logo, 540 - 112, plate.y + plate.h + 118, 224, 80);

  return canvas.toDataURL("image/png");
}

/** Same rule as the plate on the page: the biggest brush that fits, whole words if at all possible. */
function layOut(ctx: CanvasRenderingContext2D, text: string, family: string, maxWidth: number, maxHeight: number, leading: number) {
  for (const breakWords of [false, true]) {
    for (const brush of brushes) {
      const size = maxWidth * (brush / 100);
      ctx.font = `${size}px ${family}`;
      let lines = wrap(ctx, text, maxWidth, breakWords);
      if (lines.length * size * leading > maxHeight || lines.some((line) => ctx.measureText(line).width > maxWidth)) continue;
      // Pull the lines in to even lengths while there are no more of them, and none sticks out.
      for (let narrower = maxWidth - 20; !breakWords && narrower > 0; narrower -= 20) {
        const even = wrap(ctx, text, narrower, false);
        if (even.length > lines.length || even.some((line) => ctx.measureText(line).width > narrower)) break;
        lines = even;
      }
      return { lines, size };
    }
  }
  return { lines: [text], size: 24 };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, breakWords: boolean) {
  const lines: string[] = [];
  let line = "";
  // Pieces that may start a new line: words, or single letters when a word is too long for the plate.
  for (const piece of breakWords ? graphemes(text) : text.trim().split(/(?<=\s)/)) {
    if (line && ctx.measureText((line + piece).trimEnd()).width > maxWidth) {
      lines.push(line.trimEnd());
      line = "";
    }
    line += piece;
  }
  return [...lines, line.trimEnd()];
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src.slice(0, 80)}`));
    image.src = src;
  });
}

/** Firefox will not draw an SVG on a canvas unless the file says how big it is. Ours do not. */
async function loadSvg(url: string, w: number, h: number) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const svg = (await response.text()).replace("<svg ", `<svg width="${w}" height="${h}" `);
  return loadImage(`data:image/svg+xml,${encodeURIComponent(svg)}`);
}
