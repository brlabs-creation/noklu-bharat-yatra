import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/** Loaded by the page before the scene starts, so canvas lettering never falls back to a system font. */
export const SIGN_FONT = '"Baloo 2 Variable", system-ui, sans-serif';

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const c = el.getContext("2d");
  if (!c) throw new Error("2D canvas is not available");
  draw(c);
  const t = new CanvasTexture(el);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Metres of road, shoulders included, covered by the texture's width and by one repeat of its length. */
export const ROAD_TEXTURE = { width: 11, length: 24 };

/** One repeat of tarmac: worn wheel tracks, repairs, faded arrows and what somebody drew with chalk. */
export function roadTexture(look: { shoulder: string; line: string }, seed: string): CanvasTexture {
  let n = Array.from(seed).reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  const LONG = 1024;
  const w = 512;
  const px = w / ROAD_TEXTURE.width;
  const t = canvas(w, LONG, (c) => {
    c.fillStyle = look.shoulder;
    c.fillRect(0, 0, w, LONG);
    c.fillStyle = "#6d6780";
    c.fillRect(0.75 * px, 0, w - 1.5 * px, LONG);
    for (let i = 0; i < 3000; i++) {
      const x = (i * 197.3) % w;
      const y = (i * 91.7 + ((i * i) % 53)) % LONG;
      c.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(30,15,60,.05)";
      c.fillRect(x, y, 3 + (i % 3), 3);
    }
    // Slightly worn wheel tracks
    c.fillStyle = "rgba(30,15,60,.07)";
    for (const m of [2.05, 3.2, 4.95, 6.1, 7.85, 9.0]) c.fillRect((m - 0.22) * px, 0, 0.44 * px, LONG);
    // Repairs in slightly other shades
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? "rgba(36,21,71,.16)" : "rgba(255,241,214,.09)";
      c.fillRect((1.4 + rnd() * 6.5) * px, rnd() * (LONG - 130), (0.7 + rnd() * 1.3) * px, 50 + rnd() * 80);
    }
    c.fillStyle = look.line;
    c.fillRect(1.0 * px, 0, 0.16 * px, LONG);
    c.fillRect(w - 1.16 * px, 0, 0.16 * px, LONG);
    c.fillStyle = "#fff8ea";
    for (const m of [-1.45, 1.45]) for (const y of [90, 602]) c.fillRect((5.5 + m - 0.08) * px, y, 0.16 * px, 230);
    // A faded arrow straight ahead, in the middle lane
    c.fillStyle = "rgba(255,248,234,.4)";
    c.fillRect(5.42 * px, 760, 0.16 * px, 120);
    c.beginPath();
    c.moveTo(5.5 * px, 700);
    c.lineTo(5.1 * px, 775);
    c.lineTo(5.9 * px, 775);
    c.fill();
    // Children were here: hopscotch in chalk
    c.strokeStyle = "rgba(255,255,255,.3)";
    c.lineWidth = 3;
    const lane = rnd() < 0.5 ? 2.1 : 7.7;
    for (let i = 0; i < 4; i++) for (const k of i % 2 ? [-0.42, 0.42] : [0]) c.strokeRect((lane + 0.6 + k - 0.4) * px, 380 + i * 34, 0.8 * px, 32);
  });
  t.wrapT = RepeatWrapping;
  return t;
}

export type SignStyle = { bg: string; ink: string; accent: string };

export function signTexture(lines: string[], style: SignStyle, w = 768, h = 384): CanvasTexture {
  return canvas(w, h, (c) => {
    c.fillStyle = style.bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = style.accent;
    c.lineWidth = h * 0.035;
    c.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const room = (h * 0.8) / lines.length;
    lines.forEach((line, i) => {
      let size = room * 0.92;
      c.font = `800 ${size}px ${SIGN_FONT}`;
      size *= Math.min(1, (w * 0.86) / c.measureText(line).width);
      c.font = `800 ${size}px ${SIGN_FONT}`;
      const y = h * 0.1 + room * (i + 0.5) + size * 0.06;
      c.fillStyle = style.accent;
      c.fillText(line, w / 2 + size * 0.045, y + size * 0.045);
      c.fillStyle = style.ink;
      c.fillText(line, w / 2, y);
    });
  });
}

export type Board = "advert" | "film" | "shops" | "cafe";

/** Hand-painted boards along the road. All names are made up. */
export function boardTexture(board: Board): CanvasTexture {
  const line = (c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, ink: string, edge: string, wide: number) => {
    c.font = `800 ${size}px ${SIGN_FONT}`;
    const fit = Math.min(1, wide / c.measureText(text).width);
    c.font = `800 ${size * fit}px ${SIGN_FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = edge;
    c.fillText(text, x + size * 0.05, y + size * 0.05);
    c.fillStyle = ink;
    c.fillText(text, x, y);
  };
  const jelly = (c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - r, y + r * 0.8);
    c.quadraticCurveTo(x - r * 0.8, y - r, x, y - r);
    c.quadraticCurveTo(x + r * 0.8, y - r, x + r, y + r * 0.8);
    c.closePath();
    c.fill();
    for (const side of [-1, 1]) {
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x + side * r * 0.33, y - r * 0.05, r * 0.22, 0, 7);
      c.fill();
      c.fillStyle = "#241547";
      c.beginPath();
      c.arc(x + side * r * 0.3, y, r * 0.12, 0, 7);
      c.fill();
    }
  };
  if (board === "film")
    return canvas(384, 512, (c) => {
      c.fillStyle = "#ffb21a";
      c.fillRect(0, 0, 384, 512);
      c.fillStyle = "#ff7a2f";
      for (let i = 0; i < 12; i++) {
        c.beginPath();
        c.moveTo(192, 250);
        c.arc(192, 250, 420, (i / 12) * Math.PI * 2, ((i + 0.5) / 12) * Math.PI * 2);
        c.fill();
      }
      jelly(c, 126, 262, 78, "#9a5cff");
      jelly(c, 262, 250, 92, "#ff3d8b");
      c.fillStyle = "#241547";
      c.fillRect(0, 364, 384, 148);
      line(c, "WOBBLE", 192, 66, 96, "#c2145c", "#fff1d6", 340);
      line(c, "KA BADLA", 192, 418, 82, "#ffb21a", "#c2145c", 340);
      line(c, "HOUSEFULL", 192, 478, 36, "#fff1d6", "#241547", 340);
    });
  if (board === "advert")
    return canvas(768, 272, (c) => {
      c.fillStyle = "#0b7f7c";
      c.fillRect(0, 0, 768, 272);
      c.fillStyle = "#ffb21a";
      c.fillRect(0, 0, 768, 18);
      c.fillRect(0, 254, 768, 18);
      jelly(c, 118, 140, 82, "#ff7a2f");
      line(c, "SAMBHAL KE!", 478, 104, 104, "#fff1d6", "#06514f", 500);
      line(c, "JELLY ON BOARD", 478, 194, 66, "#ffb21a", "#06514f", 500);
    });
  if (board === "cafe") return signTexture(["GARAM CHAI · COLD COFFEE"], { bg: "#241547", ink: "#ffb21a", accent: "#ff3d8b" }, 768, 110);
  const shops = [["MOBILE DOCTOR", "#c2145c", "#fff1d6"], ["CHAI · SAMOSA", "#ffb21a", "#241547"], ["RAJU PUNCTURE", "#0b7f7c", "#fff1d6"]] as const;
  return canvas(512, 348, (c) =>
    shops.forEach(([text, bg, ink], i) => {
      c.fillStyle = bg;
      c.fillRect(0, i * 116, 512, 116);
      line(c, text, 256, i * 116 + 60, 74, ink, "rgb(18 8 41 / 0.35)", 460);
    }),
  );
}
