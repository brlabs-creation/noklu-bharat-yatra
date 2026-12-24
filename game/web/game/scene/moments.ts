import type { Camera, Vector3 } from "three";
import type { Tone } from "../store";

const POINTS_MS = 700;
const WORDS_MS = 1100;
const COMBINE_MS = 150;
const RISE = 40;
const GAP = 34;
const SLOTS = 10;

type Label = { el: HTMLElement; points: HTMLElement; words: HTMLElement; at: Vector3 | null; born: number; life: number; sum: number; place: Place; lift: number; half: number };
/** The jelly is followed. An impact stays where it happened, but never leaves the screen. */
export type Place = "jelly" | "impact";
export type Moment = { place: Place; at: Vector3; points: number; words?: string; tone: Tone };

/**
 * Short labels in the page, placed over things in the 3D world: points at the jelly, a crash at the crash.
 * The elements are made once and reused, so a busy second costs no layout work in React.
 */
class Moments {
  private labels: Label[] = [];
  private host: HTMLElement | null = null;

  attach(host: HTMLElement | null) {
    this.host = host;
    this.labels = [];
    if (!host) return;
    this.labels = Array.from({ length: SLOTS }, () => {
      const el = document.createElement("p");
      const points = document.createElement("b");
      const words = document.createElement("span");
      el.className = "moment";
      el.style.visibility = "hidden";
      el.append(points, words);
      host.append(el);
      return { el, points, words, at: null, born: 0, life: 0, sum: 0, place: "jelly" as Place, lift: 0, half: 0 };
    });
  }

  show({ place, at, points, words = "", tone }: Moment) {
    if (!this.host) return;
    const now = performance.now();
    const alive = this.labels.filter((l) => l.at);
    // Points that belong together are one number, not a pile of them.
    const same = !words && alive.find((l) => l.place === place && l.points.textContent && now - l.born < COMBINE_MS && Math.sign(l.sum) === Math.sign(points));
    const label = same || (this.labels.find((l) => !l.at) ?? this.labels.reduce((a, b) => (a.born < b.born ? a : b)));
    if (same) label.sum += points;
    else {
      const crowd = alive.filter((l) => l !== label && l.place === place && now - l.born < 450 && Boolean(l.words.textContent) === Boolean(words));
      Object.assign(label, { sum: points, at: at.clone(), born: now, place, life: words ? WORDS_MS : POINTS_MS, lift: Math.min(3, crowd.length) * (words ? GAP : GAP * 0.8) });
      label.words.textContent = words;
      label.el.dataset.tone = tone;
      label.el.dataset.size = words ? "big" : "small";
    }
    label.half = 0;
    label.points.textContent = label.sum === 0 ? "" : `${label.sum > 0 ? "+" : "−"}${Math.abs(label.sum)}`;
  }

  clear() {
    for (const l of this.labels) {
      l.at = null;
      l.el.style.visibility = "hidden";
    }
  }

  /** Call after the camera has moved. `jelly` is where the jelly is now. */
  update(camera: Camera, jelly: Vector3, scratch: Vector3, calm: boolean) {
    if (!this.host) return;
    const now = performance.now();
    let box: { w: number; h: number } | null = null;
    for (const l of this.labels) {
      if (!l.at) continue;
      const t = (now - l.born) / l.life;
      if (t >= 1) {
        l.at = null;
        l.el.style.visibility = "hidden";
        continue;
      }
      box ??= { w: this.host.clientWidth, h: this.host.clientHeight };
      scratch.copy(l.place === "jelly" ? jelly : l.at).project(camera);
      const behind = scratch.z > 1;
      const x = behind ? box.w / 2 : ((scratch.x + 1) / 2) * box.w;
      const y = behind ? box.h * 0.75 : ((1 - scratch.y) / 2) * box.h;
      // Points leave the jelly to its right, so they never cover its face.
      const side = l.place === "jelly" && !l.words.textContent ? Math.max(46, box.w * 0.05) : 0;
      const up = (calm ? 0 : RISE * (1 - (1 - t) ** 2)) + l.lift + (l.place === "jelly" && !side ? 54 : 0);
      const pop = calm ? 1 : Math.min(1, 0.6 + t * 6) + Math.max(0, 0.18 * Math.sin(Math.min(1, t * 6) * Math.PI));
      l.half ||= l.el.offsetWidth / 2 + 8;
      const keepX = Math.max(l.half, Math.min(box.w - l.half, x + side));
      const keepY = Math.min(box.h * 0.8, Math.max(box.h * 0.3, y - up));
      l.el.style.transform = `translate(${keepX.toFixed(1)}px, ${keepY.toFixed(1)}px) translate(-50%, -50%) scale(${pop.toFixed(3)})`;
      l.el.style.opacity = String(Math.min(1, (1 - t) * 3));
      l.el.style.visibility = "visible";
    }
  }
}

export const moments = new Moments();
