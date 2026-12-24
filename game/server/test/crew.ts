import { ColyseusTestServer } from "@colyseus/testing";
import type { Room } from "@colyseus/sdk";
import { Autopilot, DT, ROLES, createCourse, type Role, type SimEvent } from "@auto-chaos/game-core";
import { ROOM_NAME, readSim, type CrewState, type InputRejectedMessage, type MatchEventMessage, type MatchRecord } from "@auto-chaos/shared";
import { finalizer, type CrewRoom } from "../src/crewRoom";
import { MemoryResultStore } from "../src/results";
import { createServer } from "../src/server";

export const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function until<T>(what: string, check: () => T | undefined | null | false, timeout = 5000): Promise<T> {
  const end = Date.now() + timeout;
  for (;;) {
    const value = check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`Timed out waiting for: ${what}`);
    await wait(10);
  }
}

/** A real WebSocket client that only knows what the server sends it. */
export class Player {
  readonly events: SimEvent[] = [];
  readonly rejected: InputRejectedMessage[] = [];
  seq = 0;

  constructor(
    readonly room: Room<unknown, CrewState>,
    readonly role: Role,
  ) {
    room.onMessage("match_event", (m: MatchEventMessage) => this.events.push(...m.events));
    room.onMessage("input_rejected", (m: InputRejectedMessage) => this.rejected.push(m));
    room.reconnection.minUptime = 0;
  }

  get state() {
    return this.room.state;
  }
  get id() {
    return this.room.sessionId;
  }
  get me() {
    return this.state.players.get(this.id)!;
  }
  get record() {
    return this.state.record ? (JSON.parse(this.state.record) as MatchRecord) : null;
  }

  ask(action: string, payload: unknown = {}): Promise<string> {
    return this.room.request(action as never, payload as never).then(
      () => "ok",
      (e: Error & { reason?: { code: string } }) => e.reason?.code ?? `error: ${e.message}`,
    );
  }

  send(input: unknown, { role = this.role, seq = this.seq++ }: { role?: Role; seq?: unknown } = {}) {
    this.room.send("input" as never, { role, seq, input } as never);
  }

  /** Plays its role from the synced state alone, like a person looking at the screen. */
  play(): () => void {
    const brain = new Autopilot();
    const course = createCourse(this.state.seed, this.state.mapId);
    const timer = setInterval(() => {
      if (this.state.phase !== "playing" || this.state.sim.finished) return;
      const { state } = readSim(course, this.state.sim, DT);
      this.send(brain.think(this.role, course, state) ?? (this.role === "navigator" ? { ping: false } : { activate: false }));
    }, 50);
    return () => clearInterval(timer);
  }
}

export async function startServer(port: number) {
  // boot() always listens on one port for this kind of server, and the test files run side by side.
  const listening = createServer();
  await listening.listen(port);
  const server = new ColyseusTestServer(listening);
  const store = new MemoryResultStore();
  finalizer.use(store);
  return { server, store };
}

export const serverRoom = (server: ColyseusTestServer, id: string) => server.getRoomById<CrewRoom>(id);

/** Four independent clients in one room, each with their own role. */
export async function joinCrew(server: ColyseusTestServer, options: { road?: string; challenge?: string; place?: string } = {}, size = 4): Promise<Player[]> {
  const host = (await server.sdk.create(ROOM_NAME, { name: "Host", ...options })) as unknown as Room<unknown, CrewState>;
  const others = await Promise.all(ROLES.slice(1, size).map((_, i) => server.sdk.joinById(host.roomId, { name: `Friend ${i + 1}` }) as unknown as Promise<Room<unknown, CrewState>>));
  const players = [host, ...others].map((room, i) => new Player(room, ROLES[i]!));
  await until("everyone sees the whole crew", () => players.every((p) => p.state.players?.size === size));
  return players;
}

export async function readyCrew(server: ColyseusTestServer, options: { road?: string } = {}) {
  const players = await joinCrew(server, options);
  for (const p of players) await p.ask("claim_role", { role: p.role });
  await Promise.all(players.map((p) => p.ask("ready", { ready: true })));
  await until("ready", () => players.every((p) => p.state.phase === "ready"));
  return players;
}

export async function drivingCrew(server: ColyseusTestServer, options: { road?: string } = {}) {
  const players = await readyCrew(server, options);
  await players[0]!.ask("start");
  await until("playing", () => players.every((p) => p.state.phase === "playing"), 8000);
  return players;
}

/** Cuts the socket without saying goodbye, like a lost network. */
export const cut = (p: Player) => {
  const socket = (p.room.connection.transport as unknown as { ws: { terminate?(): void; close(): void } }).ws;
  if (socket.terminate) socket.terminate();
  else socket.close();
};
