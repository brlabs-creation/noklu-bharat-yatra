import type { AbilityId, SimEvent } from "@auto-chaos/game-core";

type Tone = { type?: OscillatorType; from: number; to?: number; at?: number; length: number; gain?: number };

const BPM = 112;
const SIXTEENTH = 60 / BPM / 4;
/** One bar of an original dhol-style groove. 1 = low hit, 2 = high hit. */
export type Ambience = "fields" | "rain" | "wind" | "sea" | "city";
const AMBIENCE: Record<Ambience, { frequency: number; gain: number; sway: number }> = {
  fields: { frequency: 900, gain: 0.004, sway: 0.4 },
  rain: { frequency: 4200, gain: 0.05, sway: 0.08 },
  wind: { frequency: 420, gain: 0.06, sway: 0.6 },
  sea: { frequency: 620, gain: 0.045, sway: 0.75 },
  city: { frequency: 210, gain: 0.04, sway: 0.2 },
};

const DRUM = [1, 0, 2, 2, 0, 2, 1, 0, 1, 0, 2, 0, 2, 2, 1, 2];
const BASS = [98, 0, 0, 98, 0, 0, 116.5, 0, 98, 0, 0, 130.8, 0, 0, 116.5, 0];
const TUNE = [392, 0, 466, 523, 0, 466, 392, 0, 349, 0, 392, 0, 311, 0, 349, 0, 392, 0, 466, 523, 0, 587, 523, 0, 466, 0, 392, 0, 349, 311, 392, 0];

/** Every sound is synthesised here, so there are no audio files to load or license. */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private engine: { osc: OscillatorNode; sub: OscillatorNode; chop: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private volume = 0.8;
  private nextNote = 0;
  private step = 0;
  private ambience: Ambience = "fields";
  private air: { filter: BiquadFilterNode; amp: GainNode } | null = null;
  private combo = 0;
  private comboAt = 0;

  /** Must be called from a tap or key press. Browsers block sound before that. */
  unlock() {
    if (typeof AudioContext === "undefined") return;
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      this.ctx = ctx;
      const limiter = ctx.createDynamicsCompressor();
      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(limiter).connect(ctx.destination);
      this.music = ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.master);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setVolume(volume: number) {
    this.volume = volume;
    if (this.ctx) this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.03);
  }

  suspend() {
    if (this.ctx?.state === "running") void this.ctx.suspend();
  }

  private tone({ type = "sine", from, to = from, at = 0, length, gain = 0.2 }: Tone, out: AudioNode = this.master) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(amp).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  private hiss(length: number, frequency: number, gain: number, at = 0, sweepTo = frequency, out: AudioNode = this.master) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    src.buffer = this.noise;
    src.loop = true;
    filter.type = "bandpass";
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(frequency, t);
    filter.frequency.exponentialRampToValueAtTime(sweepTo, t + length);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(amp).connect(out);
    src.start(t);
    src.stop(t + length);
  }

  private get ready() {
    return this.ctx?.state === "running";
  }

  tap() {
    if (this.ready) this.tone({ type: "triangle", from: 520, to: 780, length: 0.07, gain: 0.12 });
  }

  countdown(n: number) {
    if (!this.ready) return;
    if (n > 0) this.tone({ type: "square", from: 440, length: 0.13, gain: 0.1 });
    else this.horn();
  }

  /** A dull, wet sound for a bounce that went wrong. */
  private blop(at = 0) {
    this.tone({ from: 230, to: 82, at, length: 0.18, gain: 0.26 });
    this.tone({ from: 120, to: 170, at: at + 0.12, length: 0.09, gain: 0.12 });
  }

  horn() {
    if (!this.ready) return;
    for (const at of [0, 0.17]) for (const f of [415, 523]) this.tone({ type: "sawtooth", from: f, to: f * 0.985, at, length: 0.13, gain: 0.09 });
  }

  /** Two soft thumps, for a jelly that is nearly lost. */
  heartbeat() {
    if (!this.ready) return;
    for (const at of [0, 0.19]) this.tone({ from: at ? 64 : 78, to: 40, at, length: 0.16, gain: at ? 0.24 : 0.34 });
  }

  private power(id: AbilityId) {
    if (id === "shield") for (const [i, f] of [330, 495, 660, 990].entries()) this.tone({ from: f, at: i * 0.05, length: 0.4, gain: 0.11 });
    if (id === "turbo") {
      this.hiss(0.9, 300, 0.4, 0, 2600);
      this.tone({ type: "sawtooth", from: 90, to: 420, length: 0.7, gain: 0.13 });
    }
    if (id === "magnet") for (let i = 0; i < 5; i++) this.tone({ type: "triangle", from: 240, to: 720, at: i * 0.09, length: 0.13, gain: 0.12 });
  }

  play(e: SimEvent) {
    if (!this.ready) return;
    const now = this.ctx!.currentTime;
    switch (e.type) {
      case "drop": {
        // Quick pickups climb a scale.
        this.combo = now - this.comboAt < 0.7 ? Math.min(this.combo + 1, 9) : 0;
        this.comboAt = now;
        const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.combo]! / 12);
        this.tone({ from: f, to: f * 1.5, length: 0.13, gain: 0.16 });
        this.tone({ type: "triangle", from: f * 2, at: 0.03, length: 0.09, gain: 0.05 });
        break;
      }
      case "major_hit":
        this.hiss(0.45, 900, 0.9, 0, 120);
        this.tone({ from: 170, to: 38, length: 0.42, gain: 0.55 });
        this.tone({ type: "square", from: 620, to: 180, at: 0.05, length: 0.3, gain: 0.07 });
        break;
      case "minor_hit":
        this.tone({ from: 130, to: 48, length: 0.22, gain: 0.45 });
        this.blop(0.07);
        break;
      case "splash":
        this.hiss(0.5, 2400, 0.4, 0, 600);
        break;
      case "bounce":
        this.tone({ from: 180, to: 560, length: 0.2, gain: 0.22 });
        break;
      case "perfect_bounce":
        // A step higher with each one in a row.
        for (const [i, f] of [659, 988].entries()) this.tone({ type: "triangle", from: f * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, (e.streak ?? 1) - 1)]! / 12), at: i * 0.07, length: 0.2, gain: 0.16 });
        break;
      case "bounce_early":
        this.blop();
        break;
      case "mark":
        this.tone({ type: "triangle", from: 740, to: 880, length: 0.09, gain: 0.1 });
        break;
      case "recharge":
        for (const [i, f] of [440, 660, 880].entries()) this.tone({ type: "triangle", from: f, at: i * 0.06, length: 0.14, gain: 0.12 });
        break;
      case "smooth_breaker":
        this.tone({ from: 110, to: 75, length: 0.16, gain: 0.25 });
        break;
      case "shield_block":
        this.tone({ from: 1400, to: 260, length: 0.45, gain: 0.2 });
        this.hiss(0.3, 3200, 0.25);
        break;
      case "avoid_major":
        this.hiss(0.42, 420, 0.6, 0, 2800);
        break;
      case "ping":
        for (const at of [0, 0.12]) this.tone({ type: "square", from: 990, at, length: 0.08, gain: 0.07 });
        break;
      case "ping_empty":
      case "ability_denied":
        this.tone({ type: "square", from: 170, to: 130, length: 0.14, gain: 0.08 });
        break;
      case "fork_open":
        for (const [i, f] of [587, 784, 587, 784].entries()) this.tone({ type: "triangle", from: f, at: i * 0.11, length: 0.12, gain: 0.14 });
        break;
      case "route_chosen":
        this.tone({ type: "triangle", from: 500, to: 900, length: 0.14, gain: 0.16 });
        break;
      case "ability_on":
        this.power(e.ability!);
        break;
      case "ability_off":
        this.tone({ from: 520, to: 240, length: 0.2, gain: 0.09 });
        break;
      case "pit_stop":
        for (const [i, f] of [784, 1175].entries()) this.tone({ type: "square", from: f, at: i * 0.1, length: 0.16, gain: 0.06 });
        break;
      case "landmark":
        for (const [i, f] of [659, 880].entries()) this.tone({ from: f, at: i * 0.12, length: 0.4, gain: 0.12 });
        break;
      case "zone_clear":
      case "risky_complete":
      case "safe_complete":
      case "objective":
        for (const [i, f] of [523, 659, 784, 1047].entries()) this.tone({ type: "triangle", from: f, at: i * 0.08, length: 0.28, gain: 0.15 });
        break;
      case "finish":
        if (e.reason === "jelly_ejected") for (const [i, f] of [392, 370, 349, 262].entries()) this.tone({ type: "sawtooth", from: f, to: f * 0.96, at: i * 0.22, length: 0.3, gain: 0.1 });
        else for (const [i, f] of [523, 659, 784, 1047, 784, 1047].entries()) this.tone({ type: "triangle", from: f, at: i * 0.12, length: 0.3, gain: 0.18 });
        break;
    }
  }

  /** Called every frame. `speed` drives the engine note, `playing` fades the music in and out. */
  update(speed: number, playing: boolean, turbo: boolean) {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    if (!this.engine) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const chop = ctx.createOscillator();
      const chopDepth = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const putt = ctx.createGain();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      sub.type = "square";
      chop.type = "sawtooth";
      chopDepth.gain.value = 0.45;
      putt.gain.value = 0.55;
      gain.gain.value = 0;
      filter.type = "lowpass";
      osc.connect(filter);
      sub.connect(filter);
      chop.connect(chopDepth).connect(putt.gain);
      filter.connect(putt).connect(gain).connect(this.master);
      osc.start();
      sub.start();
      chop.start();
      this.engine = { osc, sub, chop, gain, filter };
    }
    const e = this.engine;
    const f = 42 + speed * 2.6 + (turbo ? 22 : 0);
    e.osc.frequency.setTargetAtTime(f, t, 0.06);
    e.sub.frequency.setTargetAtTime(f / 2, t, 0.06);
    e.chop.frequency.setTargetAtTime(9 + speed * 0.75, t, 0.06);
    e.filter.frequency.setTargetAtTime(260 + speed * 26, t, 0.08);
    e.gain.gain.setTargetAtTime(playing ? 0.085 : 0, t, 0.12);

    this.music.gain.setTargetAtTime(playing ? 0.5 : 0, t, 0.25);
    this.surround(playing, t);
    if (!playing) {
      this.nextNote = 0;
      return;
    }
    if (this.nextNote < t) this.nextNote = t + 0.05;
    while (this.nextNote < t + 0.16) {
      this.note(this.step++, this.nextNote - t);
      this.nextNote += SIXTEENTH;
    }
  }

  /** What the place itself sounds like: rain, wind or the sea under everything else. */
  setPlace(sound: Ambience) {
    this.ambience = sound;
  }

  private surround(on: boolean, t: number) {
    const { frequency, gain, sway } = AMBIENCE[this.ambience];
    if (!this.air) {
      const ctx = this.ctx!;
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const amp = ctx.createGain();
      src.buffer = this.noise;
      src.loop = true;
      filter.type = "bandpass";
      filter.Q.value = 0.6;
      amp.gain.value = 0;
      src.connect(filter).connect(amp).connect(this.master);
      src.start();
      this.air = { filter, amp };
    }
    // Waves and gusts come and go.
    const swell = 1 + Math.sin((t * Math.PI * 2) / 5.5) * sway;
    this.air.filter.frequency.setTargetAtTime(frequency * (1 + (swell - 1) * 0.35), t, 0.2);
    this.air.amp.gain.setTargetAtTime(on ? gain * swell : 0, t, 0.3);
    if (on && this.ambience === "fields" && Math.random() < 0.004) for (const k of [0, 1, 2]) this.tone({ from: 2300 + Math.random() * 900, to: 2900, at: k * 0.11, length: 0.07, gain: 0.018 });
  }

  private note(step: number, at: number) {
    const hit = DRUM[step % 16];
    if (hit === 1) this.tone({ from: 150, to: 52, at, length: 0.2, gain: 0.4 }, this.music);
    if (hit === 2) {
      this.tone({ from: 430, to: 300, at, length: 0.07, gain: 0.13 }, this.music);
      this.hiss(0.04, 3800, 0.14, at, 3800, this.music);
    }
    const bass = BASS[step % 16]!;
    if (bass) this.tone({ type: "triangle", from: bass, at, length: 0.22, gain: 0.3 }, this.music);
    const tune = TUNE[step % 32]!;
    if (tune && Math.floor(step / 32) % 2 === 1) this.tone({ type: "square", from: tune, at, length: 0.14, gain: 0.045 }, this.music);
  }
}

export const audio = new AudioEngine();
