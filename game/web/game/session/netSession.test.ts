import { Autopilot, DT, ROLES, SeatMap, createCourse, createSim, neutralControls, stepSim, type Role, type RoleInputs } from "@auto-chaos/game-core";
import { SimSnapshot, writeSim } from "@auto-chaos/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NetSession } from "./netSession";

/** A server and one browser joined by a pretend network. Time is simulated, so the numbers repeat exactly. */
class Lab {
  readonly course = createCourse("CHAOS");
  readonly server = createSim(this.course);
  readonly controls = neutralControls();
  readonly seats = new SeatMap(true);
  readonly pilot = new Autopilot();
  readonly client: NetSession;
  private down: { at: number; run: () => void }[] = [];
  private up: { at: number; run: () => void }[] = [];
  private seq = 0;
  private ack = -1;
  private pilotSeq = 0;
  private debt = 0;
  private noise = 7;
  now = 0;

  constructor(
    readonly oneWay: number,
    readonly jitter: number,
    readonly me: Role,
  ) {
    for (const r of ROLES) this.seats.claim(r, r === me ? "me" : "pilot");
    this.client = new NetSession("CHAOS", "highway-fields", (role, input) => {
      const seq = this.seq++;
      this.post(this.up, () => {
        if (!this.seats.accept(this.controls, { playerId: "me", role, seq, input })) this.ack = seq;
      });
      return seq;
    });
    this.client.role = me;
    this.client.roundTripMs = oneWay * 2;
  }

  /** TCP keeps order, so a late message also holds back the ones behind it. */
  private post(queue: { at: number; run: () => void }[], run: () => void) {
    this.noise = (this.noise * 16807) % 2147483647;
    const at = this.now + this.oneWay + (this.noise / 2147483647) * this.jitter;
    queue.push({ at: Math.max(at, queue.at(-1)?.at ?? 0), run });
  }

  private sent = 0;

  frame(ms = 1000 / 60) {
    this.now += ms;
    vi.advanceTimersByTime(ms);
    for (const q of [this.up, this.down]) while (q[0] && q[0].at <= this.now) q.shift()!.run();
    this.debt += ms / 1000;
    while (this.debt >= DT) {
      this.debt -= DT;
      for (const role of ROLES) {
        if (role === this.me) continue;
        const input = this.pilot.think(role, this.course, this.server);
        if (input) this.seats.accept(this.controls, { playerId: "pilot", role, seq: this.pilotSeq++, input });
      }
      stepSim(this.course, this.server, this.controls);
    }
    if (this.now - this.sent >= 50) {
      this.sent = this.now;
      const snap = new SimSnapshot();
      for (const h of this.server.hazards) snap.hazards.push(h);
      for (const d of this.server.drops) snap.drops.push(Number(d));
      writeSim(snap, this.server, this.controls);
      const ack = this.ack;
      this.post(this.down, () => this.client.receive(snap, ack));
    }
    this.client.advance(ms / 1000);
  }

  run(seconds: number, each?: (i: number) => void) {
    for (let i = 0; i < seconds * 60; i++) {
      this.frame();
      each?.(i);
    }
  }
}

describe("online session", () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ["performance", "Date"] }));
  afterEach(() => void vi.useRealTimers());

  it("turns the auto on this screen before the server has heard about it", () => {
    const lab = new Lab(60, 0, "driver");
    lab.run(3);
    const before = lab.client.view.x;
    lab.client.send("driver", { steer: 1 });
    // 50 ms later the message, which needs 60 ms, is still on its way.
    lab.run(0.05);
    expect(lab.server.x).toBeCloseTo(before, 0);
    expect(lab.controls.steer).toBe(0);
    expect(lab.client.view.lateralVelocity).toBeGreaterThan(1);
  });

  it.each([
    [10, 5],
    [60, 30],
    [120, 80],
  ])("moves smoothly with %i ms each way and %i ms of jitter", (oneWay, jitter) => {
    const lab = new Lab(oneWay, jitter, "driver");
    lab.run(4);
    let worst = 0;
    let backwards = 0;
    let previous = lab.client.view.s;
    lab.run(20, (i) => {
      if (i % 40 === 0) lab.client.send("driver", { steer: ((i / 40) % 3) - 1 } satisfies RoleInputs["driver"]);
      const moved = lab.client.view.s - previous;
      previous = lab.client.view.s;
      worst = Math.max(worst, Math.abs(moved - lab.client.view.speed / 60));
      if (moved < 0) backwards++;
    });
    console.log(`${oneWay}±${jitter} ms: worst uneven frame ${(worst * 100).toFixed(0)} cm`);
    expect(backwards).toBe(0);
    expect(worst).toBeLessThan(0.35);
  });

  it("shows only the server's score and hits, whatever it predicted", () => {
    const lab = new Lab(120, 80, "driver");
    lab.run(20, (i) => {
      if (i % 30 === 0) lab.client.send("driver", { steer: i % 60 ? 1 : -1 });
      expect(lab.client.state.score).toBeLessThanOrEqual(lab.server.score + 300);
    });
    lab.client.send("driver", { steer: 0 });
    // Stop the server and let the last snapshots arrive.
    const { score, tick } = lab.server;
    lab.server.finished = "time_up";
    lab.run(1);
    expect(lab.client.state.score).toBe(score);
    expect(lab.client.state.tick).toBeGreaterThanOrEqual(tick - 2);
  });

  it("will not send another role's controls", () => {
    const lab = new Lab(20, 0, "navigator");
    expect(lab.client.send("driver", { steer: 1 })).toBe("not_role_owner");
  });
});
