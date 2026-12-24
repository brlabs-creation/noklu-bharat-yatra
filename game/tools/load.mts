/**
 * Starts its own game server and fills it with crews of four over real sockets. The players are SYNTHETIC.
 *
 * npx tsx tools/load.mts            netcode at three connection qualities, then 25, 100 and 200 rooms at once (about 2 minutes)
 * npx tsx tools/load.mts net        only the connection qualities
 * npx tsx tools/load.mts rooms 50   only that many rooms
 *
 * Build the server first: npm run build -w @auto-chaos/game-server
 */
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { Client, type Room } from "@colyseus/sdk";
import { NetSession } from "../web/game/session/netSession";
import { Autopilot, ROLES, type Role, type RoleInputs } from "../packages/game-core/src/index";
import { CrewState, ROOM_NAME, type MatchEventMessage } from "../packages/shared/src/index";

const PORT = 2650;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const sorted = (v: number[]) => v.slice().sort((a, b) => a - b);
const at = (v: number[], q: number) => (v.length ? +sorted(v)[Math.min(v.length - 1, Math.floor(v.length * q))]!.toFixed(3) : 0);

type Job = { url: string; rooms: number; seconds: number };
type Report = { failed: number; played: number; ack: number[]; gap: number[]; steerError: number[]; rejected: number };

/** One crew. Every player steers from what its own browser code shows, at 10 inputs a second. */
async function crew(job: Job, out: Report) {
  const rooms: Room<unknown, CrewState>[] = [await new Client(job.url).create<CrewState>(ROOM_NAME, {}, CrewState as never)];
  for (let i = 1; i < 4; i++) rooms.push(await new Client(job.url).joinById<CrewState>(rooms[0]!.roomId, {}, CrewState as never));
  const stops: (() => void)[] = [];
  let ticks = 0;
  for (const [i, room] of rooms.entries()) {
    const role = ROLES[i]!;
    let session: NetSession | null = null;
    let seq = 0;
    let last = 0;
    const sent = new Map<number, number>();
    const guessed = new Map<number, number>();
    const pilot = new Autopilot();
    room.onMessage("match_event", (m: MatchEventMessage) => session?.receiveEvents(m));
    room.onMessage("input_rejected", () => out.rejected++);
    room.onStateChange((state) => {
      if (state.phase !== "playing" || !state.matchId) return;
      const now = performance.now();
      if (!session) {
        session = new NetSession(state.seed, state.mapId, (r, input) => {
          sent.set(seq, performance.now());
          room.send("input" as never, { role: r, seq, input } as never);
          return seq++;
        });
        session.role = role;
      }
      if (last) out.gap.push(now - last);
      last = now;
      const ack = state.players.get(room.sessionId)!.ack;
      for (const [n, when] of sent) {
        if (n > ack) break;
        out.ack.push(now - when);
        // The browser measures this with clock messages. The acknowledged input tells the same story here.
        session.roundTripMs += (now - when - session.roundTripMs) * 0.1;
        sent.delete(n);
      }
      session.receive(state.sim, ack, now);
      if (role === "driver") {
        ticks = state.sim.tick;
        const x = guessed.get(state.sim.tick);
        if (x !== undefined) out.steerError.push(Math.abs(x - state.sim.x));
        for (const t of guessed.keys()) if (t <= state.sim.tick) guessed.delete(t);
      }
    });
    let frame = performance.now();
    let n = 0;
    const timer = setInterval(() => {
      const now = performance.now();
      const seconds = (now - frame) / 1000;
      frame = now;
      if (!session || room.state.phase !== "playing") return;
      session.advance(seconds);
      const guess = (session as unknown as { guess: { tick: number; x: number } }).guess;
      if (role === "driver" && !guessed.has(guess.tick)) guessed.set(guess.tick, guess.x);
      if (n++ % 3) return;
      const input = pilot.think(role, session.course, session.state) ?? (role === "navigator" ? { ping: false } : { activate: false });
      session.send(role, input as RoleInputs[Role]);
    }, 33);
    stops.push(() => clearInterval(timer));
  }
  try {
    for (const [i, room] of rooms.entries()) await room.request("claim_role" as never, { role: ROLES[i]! } as never);
    for (const room of rooms) await room.request("ready" as never, { ready: true } as never);
    await wait(150);
    await rooms[0]!.request("start" as never, {} as never);
    await wait(3500 + job.seconds * 1000);
    if (ticks > job.seconds * 30 * 0.8 || rooms[0]!.state.record) out.played++;
    else out.failed++;
  } finally {
    stops.forEach((stop) => stop());
    await Promise.all(rooms.map((r) => r.leave().catch(() => {})));
  }
}

async function runJob(job: Job): Promise<Report> {
  const out: Report = { failed: 0, played: 0, ack: [], gap: [], steerError: [], rejected: 0 };
  await Promise.all(
    Array.from({ length: job.rooms }, async (_, i) => {
      await wait(i * 40);
      await crew(job, out).catch((e: Error) => {
        out.failed++;
        console.error(e.message);
      });
    }),
  );
  return out;
}

/** A TCP middleman that delays both directions and counts bytes. TCP keeps order, so late data holds back the rest. */
function slowLine(port: number, delay: number, jitter: number) {
  const bytes = { down: 0, up: 0 };
  const pipe = (from: Socket, to: Socket, way: "down" | "up") => {
    let free = 0;
    // Timers that end together may fire in any order, so each one sends whatever is oldest.
    const queue: (Buffer | null)[] = [];
    const later = (item: Buffer | null) => {
      free = Math.max(free, performance.now() + delay + Math.random() * jitter);
      queue.push(item);
      setTimeout(() => {
        const next = queue.shift();
        if (!next) to.destroy();
        else if (to.writable) to.write(next);
      }, Math.max(0, free - performance.now()));
    };
    from.on("data", (chunk: Buffer) => {
      bytes[way] += chunk.length;
      later(chunk);
    });
    from.on("close", () => later(null));
    from.on("error", () => to.destroy());
  };
  const server = createServer((a) => {
    const b = connect(PORT, "127.0.0.1");
    a.setNoDelay(true);
    b.setNoDelay(true);
    pipe(a, b, "up");
    pipe(b, a, "down");
  }).listen(port, "127.0.0.1");
  return { bytes, close: () => server.close() };
}

async function metrics() {
  const text = await (await fetch(`http://127.0.0.1:${PORT}/metrics`)).text();
  const read = (name: string) => Number(new RegExp(`^auto_chaos_${name.replace(/[{}"]/g, "\\$&")} (.+)$`, "m").exec(text)?.[1]);
  return { cpu: read("cpu_seconds_total"), p50: read('tick_ms{quantile="p50"}'), p99: read('tick_ms{quantile="p99"}'), max: read('tick_ms{quantile="max"}'), loop: read("event_loop_delay_p99_ms"), memory: read("memory_bytes"), messages: read("messages_total"), errors: read("errors_total") };
}

async function withServer<T>(work: () => Promise<T>): Promise<T> {
  const dataDir = await mkdtemp(join(tmpdir(), "auto-chaos-load-"));
  const child = spawn(process.execPath, ["dist/index.js"], {
    cwd: new URL("../server/", import.meta.url),
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, INTERNAL_SECRET: "", METRICS_TOKEN: "", ALLOWED_ORIGINS: "", NODE_ENV: "development", MAX_ROOMS: "2000", CREATES_PER_MINUTE: "10000", JOINS_PER_MINUTE: "10000", LOG_LEVEL: "error" },
    stdio: ["ignore", "ignore", "inherit"],
  });
  try {
    for (let i = 0; ; i++) {
      if (await fetch(`http://127.0.0.1:${PORT}/healthz`).then((r) => r.ok, () => false)) break;
      if (i > 100) throw new Error("The game server did not start");
      await wait(100);
    }
    return await work();
  } finally {
    child.kill();
    await new Promise((done) => child.once("exit", done));
    await rm(dataDir, { recursive: true, force: true });
  }
}

const inWorker = (job: Job) =>
  new Promise<Report>((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: job, execArgv: ["--import", "tsx"] });
    w.once("message", resolve).once("error", reject);
  });

if (!isMainThread) {
  parentPort!.postMessage(await runJob(workerData as Job));
} else {
  const [what, count] = process.argv.slice(2);
  if (what !== "rooms") {
    const lines = [
      { name: "same machine", delay: 0, jitter: 0 },
      { name: "good 4G, 50 ms round trip", delay: 20, jitter: 10 },
      { name: "poor 4G, 150 ms and jumpy", delay: 60, jitter: 30 },
      { name: "bad line, 300 ms and very jumpy", delay: 110, jitter: 80 },
    ];
    await withServer(async () => {
      const table = await Promise.all(
        lines.map(async (line, i) => {
          const proxy = slowLine(PORT + 1 + i, line.delay, line.jitter);
          const rooms = 3;
          const seconds = 40;
          const r = await inWorker({ url: `http://127.0.0.1:${PORT + 1 + i}`, rooms, seconds });
          proxy.close();
          return [line.name, { "runs ok": `${r.played}/${rooms}`, "input to answer ms": `${Math.round(at(r.ack, 0.5))} / p95 ${Math.round(at(r.ack, 0.95))}`, "update gap ms p95": Math.round(at(r.gap, 0.95)), "steer guess off by m": `${at(r.steerError, 0.5)} / p95 ${at(r.steerError, 0.95)}`, "KB/s down per player": +(proxy.bytes.down / rooms / 4 / seconds / 1024).toFixed(1), "KB/s up": +(proxy.bytes.up / rooms / 4 / seconds / 1024).toFixed(1), refused: r.rejected }];
        }),
      );
      console.table(Object.fromEntries(table));
    });
  }
  if (what !== "net") {
    const table: Record<string, object> = {};
    for (const rooms of count ? [Number(count)] : [25, 100, 200]) {
      await withServer(async () => {
        const workers = 5;
        const seconds = 20;
        const running = Promise.all(Array.from({ length: workers }, (_, i) => inWorker({ url: `http://127.0.0.1:${PORT}`, rooms: Math.floor(rooms / workers) + (i < rooms % workers ? 1 : 0), seconds })));
        await wait(8000 + (rooms / workers) * 40);
        const before = await metrics();
        await wait(10_000);
        const after = await metrics();
        const all = await running;
        const sum = (f: (r: Report) => number) => all.reduce((a, r) => a + f(r), 0);
        const gaps = all.flatMap((r) => r.gap);
        table[`${rooms} rooms, ${rooms * 4} players`] = { "runs ok": `${sum((r) => r.played)}/${rooms}`, "CPU % of one core": Math.round(((after.cpu - before.cpu) / 10) * 100), "tick ms p50": after.p50, "p99": after.p99, "max": after.max, "event loop p99 ms": after.loop, "messages/s in": Math.round((after.messages - before.messages) / 10), "memory MB": Math.round(after.memory / 2 ** 20), "update gap ms p95": Math.round(at(gaps, 0.95)), errors: after.errors };
      });
    }
    console.table(table);
  }
}
