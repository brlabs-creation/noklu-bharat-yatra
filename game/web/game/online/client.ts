import { Client, CloseCode, type Room } from "@colyseus/sdk";
import type { Role, RoleInputs } from "@auto-chaos/game-core";
import { CLOSE, CrewState, NET, ROOM_NAME, type ActionError, type InputRejectedMessage, type JoinError, type Look, type MatchEventMessage, type MatchRecord, type RoomInfo } from "@auto-chaos/shared";
import { deviceClass } from "@game/lib/track";
import { useGame } from "../store";
import { NetSession } from "../session/netSession";
import { offline, useOnline, type CrewMember, type Room as RoomView } from "./store";

const TOKEN_KEY = "auto-chaos:seat";
const CLOCK_SAMPLES = 4;
const CLOCK_EVERY_MS = 4000;
const CONNECT_TIMEOUT_MS = 12000;
/** Extra time after the server's own limit, for a slow last try. */
const GIVE_UP_AFTER_S = 4;

/** Keeps the room in the address bar, so a reload or a copied address leads back to it. */
const showInAddress = (code: string | null) => {
  const url = new URL(location.href);
  if (code) url.searchParams.set("room", code);
  else url.searchParams.delete("room");
  history.replaceState(null, "", url);
};

/** The server sends these parts as JSON text, empty when there is nothing. */
const parse = <T>(text: string): T | null => (text ? (JSON.parse(text) as T) : null);

/** On the same machine or Wi-Fi the game server sits next to the website. In production, set the variable. */
const serverUrl = () => process.env.NEXT_PUBLIC_GAME_SERVER_URL || `${location.protocol}//${location.hostname}:2567`;

const saved = {
  get(): { code: string; token: string } | null {
    try {
      const v: unknown = JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? "null");
      return v && typeof v === "object" && "code" in v && "token" in v ? (v as { code: string; token: string }) : null;
    } catch {
      return null;
    }
  },
  set(value: { code: string; token: string } | null) {
    try {
      if (value) sessionStorage.setItem(TOKEN_KEY, JSON.stringify(value));
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {}
  },
};

export type OnlineEvents = {
  /** A new road: build its world and use this session. */
  onRoad(session: NetSession): void;
  /** Called after every change from the server. */
  onChange(state: CrewState, session: NetSession): void;
  /** The room is over for this player. */
  onEnd(): void;
};

export type Guest = { name: string; look: Look };

/** The browser's end of a crew room. It shows what the server says and asks for changes. It decides nothing. */
class OnlineRoom {
  private room: Room<unknown, CrewState> | null = null;
  private session: NetSession | null = null;
  private round = -1;
  private place = "";
  private seq = 0;
  private shown = "";
  private clockTimer: ReturnType<typeof setInterval> | undefined;
  private giveUpTimer: ReturnType<typeof setTimeout> | undefined;
  /** Goes up on every new attempt, so a slow old one cannot take over. */
  private attempt = 0;
  events: OnlineEvents | null = null;

  /** True if this tab had a seat in that room before the page was reloaded. */
  hasSeat(code: string) {
    return saved.get()?.code === code;
  }

  create(guest: Guest, options: { road?: string; place?: string; challenge?: string; campaign?: string } = {}) {
    return this.open((c) => c.create<CrewState>(ROOM_NAME, { ...guest, device: deviceClass(), ...(options.challenge ? {} : { place: useGame.getState().place }), ...options }, CrewState as never));
  }

  async join(code: string, guest: Guest) {
    const seat = saved.get();
    if (seat?.code === code) {
      if (await this.open((c) => c.reconnect<CrewState>(seat.token, CrewState as never), null)) return true;
      saved.set(null);
    }
    return this.open((c) => c.joinById<CrewState>(code, { ...guest, device: deviceClass() }, CrewState as never), code);
  }

  private async open(connect: (client: Client) => Promise<unknown>, code?: string | null): Promise<boolean> {
    const attempt = ++this.attempt;
    useOnline.setState({ ...offline, link: "connecting" });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const joining = connect(new Client(serverUrl())) as Promise<Room<unknown, CrewState>>;
      const tooSlow = new Promise<never>((_, fail) => (timer = setTimeout(() => fail(new Error("timeout")), CONNECT_TIMEOUT_MS)));
      // If the player gave up waiting, leave the room we still got into.
      joining.then(
        (late) => {
          if (attempt !== this.attempt) void late.leave();
        },
        () => {},
      );
      const room = await Promise.race([joining, tooSlow]);
      if (attempt !== this.attempt) return false;
      this.attach(room);
      return true;
    } catch (error) {
      if (attempt !== this.attempt) return false;
      this.attempt++;
      if (code === null) return false;
      const joinError = await this.explain(error, code);
      if (attempt + 1 === this.attempt) useOnline.setState({ ...offline, joinError });
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  private async explain(error: unknown, code?: string | null): Promise<JoinError> {
    const message = error instanceof Error ? error.message : "";
    if (/too_many_requests/.test(message)) return "too_many_requests";
    if (/server_full/.test(message)) return "server_full";
    const challenge = /challenge_(not_found|over|rules|unavailable)/.exec(message)?.[0];
    if (challenge) return challenge as JoinError;
    if (!code) return "unreachable";
    try {
      const reply = await fetch(`${serverUrl()}/rooms/${code}`, { signal: AbortSignal.timeout(5000) });
      if (reply.status === 404) return "not_found";
      if (reply.status === 429) return "too_many_requests";
      const info = (await reply.json()) as RoomInfo;
      return info.phase === "waiting" || info.phase === "ready" ? "full" : "playing";
    } catch {
      return "unreachable";
    }
  }

  private attach(room: Room<unknown, CrewState>) {
    this.room = room;
    this.round = -1;
    this.shown = "";
    // Retry quickly for as long as the server keeps the seat.
    Object.assign(room.reconnection, { minUptime: 0, delay: 250, minDelay: 250, maxDelay: 1500, maxEnqueuedMessages: 0 });
    saved.set({ code: room.roomId, token: room.reconnectionToken });
    showInAddress(room.roomId);

    room.onStateChange((state) => this.receive(state));
    room.onMessage("match_event", (m: MatchEventMessage) => m.matchId === room.state.matchId && this.session?.receiveEvents(m));
    room.onMessage("input_rejected", (m: InputRejectedMessage) => {
      if (process.env.NODE_ENV !== "production") console.info("input rejected", m);
    });
    room.onDrop(() => {
      // A last try can still fail after this player was told that the seat is gone.
      if (this.room !== room) return;
      // Every failed try reports another drop. Only the first one starts the clock.
      if (useOnline.getState().link === "reconnecting") return;
      const held = room.state.graceSeconds || NET.reconnectSeconds;
      room.reconnection.maxRetries = Math.ceil(held / 1.5) + 4;
      useOnline.setState({ link: "reconnecting", seatHeldUntil: Date.now() + held * 1000 });
      // A dead server can take seconds to refuse each try. Nobody should wait for a seat that is no longer held.
      clearTimeout(this.giveUpTimer);
      this.giveUpTimer = setTimeout(() => {
        room.reconnection.enabled = false;
        this.end(room, "connection");
      }, (held + GIVE_UP_AFTER_S) * 1000);
    });
    room.onReconnect(() => {
      clearTimeout(this.giveUpTimer);
      // Too late: this player was already told that the connection is gone.
      if (this.room !== room) return void room.leave();
      saved.set({ code: room.roomId, token: room.reconnectionToken });
      useOnline.setState({ link: "online" });
      void this.syncClock();
    });
    room.onLeave((code) => {
      this.end(room, code === CLOSE.roomExpired ? "expired" : code === CloseCode.SERVER_SHUTDOWN ? "server" : "connection");
    });
    room.onError((code, message) => console.warn("Room error", code, message));

    useOnline.setState({ ...offline, link: "online" });
    void this.syncClock();
    this.clockTimer = setInterval(() => void this.syncClock(), CLOCK_EVERY_MS);
    if (room.state?.phase) this.receive(room.state);
  }

  /** Tells the player that the room is gone. */
  private end(room: Room<unknown, CrewState>, lost: "expired" | "server" | "connection") {
    if (this.room !== room) return;
    this.detach();
    useOnline.setState({ ...offline, link: "lost", lost });
    this.events?.onEnd();
  }

  private detach() {
    clearInterval(this.clockTimer);
    clearTimeout(this.giveUpTimer);
    this.room = null;
    this.session = null;
    this.round = -1;
    saved.set(null);
  }

  /** The quickest of a few round trips gives the best estimate of the server's clock. */
  private async syncClock() {
    const room = this.room;
    if (!room || useOnline.getState().link !== "online") return;
    let best = { rtt: Infinity, offset: 0 };
    try {
      for (let i = 0; i < CLOCK_SAMPLES; i++) {
        const sent = performance.now();
        const server = (await room.request("clock" as never, {} as never)) as unknown as number;
        const rtt = performance.now() - sent;
        if (rtt < best.rtt) best = { rtt, offset: server + rtt / 2 - Date.now() };
      }
    } catch {
      return;
    }
    if (this.room !== room) return;
    if (this.session) this.session.roundTripMs = best.rtt;
    useOnline.setState({ ping: Math.round(best.rtt), clockOffset: best.offset });
  }

  private receive(state: CrewState) {
    const room = this.room;
    if (!room || !state.players) return;
    const mine = state.players.get(room.sessionId);
    if (!mine) return;

    const crew: (CrewMember & { order: number })[] = [];
    state.players.forEach((p, id) => crew.push({ id, name: p.name, look: p.look, role: p.role, vote: p.vote, ready: p.ready, status: p.status, autopilot: p.autopilot, graceEndsAt: p.graceEndsAt, order: p.order }));
    crew.sort((a, b) => a.order - b.order);
    const view: RoomView = { code: room.roomId, phase: state.phase, meId: room.sessionId, hostId: state.hostId, crewName: state.crewName, autofill: state.autofill, place: state.mapId, challenge: parse(state.challenge), saved: parse(state.saved), madeChallenge: state.madeChallenge, crew };
    // The state changes 20 times a second in a match. React only hears about the lobby part when it differs.
    const key = JSON.stringify(view);
    if (key !== this.shown) {
      this.shown = key;
      useOnline.setState({ room: view });
    }

    if (state.round !== this.round || state.mapId !== this.place) {
      this.round = state.round;
      this.place = state.mapId;
      this.seq = mine.ack + 1;
      this.session = new NetSession(state.seed, state.mapId, (role, input) => this.transmit(role, input));
      this.session.roundTripMs = useOnline.getState().ping || 80;
      this.events?.onRoad(this.session);
    }
    const session = this.session!;
    session.role = mine.role || null;
    if (state.sim && state.matchId) session.receive(state.sim, mine.ack);
    if (state.record && !session.result()) session.receiveResult((JSON.parse(state.record) as MatchRecord).result);
    this.events?.onChange(state, session);
  }

  private transmit(role: Role, input: RoleInputs[Role]): number | null {
    if (!this.room || useOnline.getState().link !== "online" || this.room.state.phase !== "playing") return null;
    const seq = this.seq++;
    this.room.send("input" as never, { role, seq, input } as never);
    return seq;
  }

  /** Asks the server for a lobby change. The screen only changes once the server agrees. */
  async ask(action: "claim_role" | "release_role" | "assign_role" | "ready" | "rename" | "look" | "crew_name" | "make_challenge" | "autofill" | "destination" | "start" | "again", payload: object = {}): Promise<boolean> {
    if (!this.room) return false;
    try {
      await this.room.request(action as never, payload as never);
      useOnline.setState({ actionError: null });
      return true;
    } catch (error) {
      const code = (error as { reason?: { code?: ActionError } }).reason?.code;
      if (code) useOnline.setState({ actionError: code });
      return false;
    }
  }

  leave() {
    this.attempt++;
    const room = this.room;
    this.detach();
    useOnline.setState({ ...offline });
    showInAddress(null);
    void room?.leave();
  }
}

export const online = new OnlineRoom();
