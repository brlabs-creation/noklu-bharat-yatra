import { monitorEventLoopDelay } from "node:perf_hooks";

const COUNTERS = ["rooms_created", "rooms_closed", "players_joined", "messages", "inputs_accepted", "inputs_rejected", "inputs_expired", "disconnects", "reconnects", "reconnects_failed", "matches_started", "matches_finished", "matches_abandoned", "results_delivered", "results_retried", "errors"] as const;
type Counter = (typeof COUNTERS)[number];

const WINDOW = 4096;

/** Process-wide numbers for the /metrics page. Holds no personal data. */
class Metrics {
  private readonly counts = Object.fromEntries(COUNTERS.map((c) => [c, 0])) as Record<Counter, number>;
  private readonly ticks = new Float64Array(WINDOW);
  private tickCount = 0;
  private readonly loop = monitorEventLoopDelay({ resolution: 20 });
  rooms = 0;
  players = 0;

  constructor() {
    this.loop.enable();
  }

  add(name: Counter, by = 1) {
    this.counts[name] += by;
  }

  get(name: Counter) {
    return this.counts[name];
  }

  tick(ms: number) {
    this.ticks[this.tickCount++ % WINDOW] = ms;
  }

  /** Milliseconds of work per match tick, over the latest ticks. */
  tickTimes() {
    const sorted = this.ticks.slice(0, Math.min(this.tickCount, WINDOW)).sort();
    const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
    return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
  }

  /** Prometheus text format. */
  render(): string {
    const lines: string[] = [];
    const put = (name: string, type: string, value: number, labels = "") => lines.push(`# TYPE auto_chaos_${name} ${type}`, `auto_chaos_${name}${labels} ${value}`);
    put("rooms", "gauge", this.rooms);
    put("players", "gauge", this.players);
    for (const c of COUNTERS) put(`${c}_total`, "counter", this.counts[c]);
    lines.push("# TYPE auto_chaos_tick_ms gauge");
    for (const [q, v] of Object.entries(this.tickTimes())) lines.push(`auto_chaos_tick_ms{quantile="${q}"} ${v.toFixed(4)}`);
    put("event_loop_delay_p99_ms", "gauge", Number((this.loop.percentile(99) / 1e6).toFixed(2)));
    put("memory_bytes", "gauge", process.memoryUsage().rss);
    const cpu = process.cpuUsage();
    put("cpu_seconds_total", "counter", (cpu.user + cpu.system) / 1e6);
    return `${lines.join("\n")}\n`;
  }
}

export const metrics = new Metrics();
