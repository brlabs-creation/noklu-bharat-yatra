import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Challenge, ChallengeError, MatchRecord, Verdict } from "@auto-chaos/shared";
import type { EventMessage, EventName } from "@auto-chaos/shared/analytics";
import { signRequest } from "@auto-chaos/shared/signing";
import { env } from "./env";
import { log } from "./log";
import { metrics } from "./metrics";

export class WebsiteError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`Website answered ${status} ${code}`);
  }
}

/** A signed call to the website. Players' browsers cannot make one. */
async function call<T>(path: string, body: unknown): Promise<T> {
  if (!env.internalSecret) throw new WebsiteError(0, "not_set_up");
  const text = JSON.stringify(body);
  const reply = await fetch(`${env.webUrl}${path}`, {
    method: "POST",
    body: text,
    headers: { "content-type": "application/json", ...signRequest(env.internalSecret, "POST", path, text) },
    signal: AbortSignal.timeout(6000),
    redirect: "error",
  });
  const answer = (await reply.json().catch(() => ({}))) as { error?: string };
  if (!reply.ok) throw new WebsiteError(reply.status, answer.error ?? "failed");
  return answer as T;
}

export async function openChallenge(id: string): Promise<Challenge | ChallengeError> {
  try {
    return await call<Challenge>(`/game/api/internal/challenges/${id}`, null);
  } catch (error) {
    if (error instanceof WebsiteError && error.status === 404) return "challenge_not_found";
    log.warn("challenge_lookup_failed", { message: String(error) });
    return "challenge_unavailable";
  }
}

export const makeChallenge = (matchId: string, crewName: string) => call<Challenge>("/game/api/internal/challenges", { matchId, crewName });

// ---- Results ----

type Delivery = { record: MatchRecord; attempt: { challengeId: string; crewName: string } | null };
type Done = (verdict: Verdict) => void;

/**
 * Hands finished runs to the website. Each one is first written to disk and only removed once the website has it,
 * so a restart or an outage loses nothing. Sending twice is harmless: the website keeps the first.
 */
export class Outbox {
  private readonly dir: string;
  private readonly waiting = new Map<string, Done>();
  private timer: NodeJS.Timeout | undefined;
  private busy = false;

  constructor(
    dataDir: string,
    private readonly send: (delivery: Delivery) => Promise<Verdict> = (d) => call("/game/api/internal/matches", d),
    private readonly everyMs = 5000,
  ) {
    this.dir = join(dataDir, "outbox");
  }

  /** `done` is called at once or after any number of retries. */
  async add(delivery: Delivery, done: Done) {
    const id = delivery.record.matchId;
    // Player names stay on this server.
    const record = { ...delivery.record, crew: delivery.record.crew.map((c) => ({ ...c, name: "" })) };
    this.waiting.set(id, done);
    await mkdir(this.dir, { recursive: true });
    const file = join(this.dir, `${id}.json`);
    // A half-written file must never look finished.
    await writeFile(`${file}.tmp`, JSON.stringify({ ...delivery, record }));
    await rename(`${file}.tmp`, file);
    await this.deliver(id);
  }

  private async deliver(id: string): Promise<void> {
    const file = join(this.dir, `${id}.json`);
    try {
      const verdict = await this.send(JSON.parse(await readFile(file, "utf8")) as Delivery);
      await rm(file, { force: true });
      metrics.add("results_delivered");
      this.waiting.get(id)?.(verdict);
      this.waiting.delete(id);
    } catch (error) {
      metrics.add("results_retried");
      // The website understood and said no. Asking again cannot help, so the file is kept for a person to look at.
      if (error instanceof WebsiteError && error.status === 400) {
        await rename(file, `${file}.refused`);
        this.waiting.delete(id);
        metrics.add("errors");
        log.error("result_refused", { matchId: id });
      } else log.warn("result_not_delivered", { matchId: id, message: String(error) });
    }
  }

  async retry() {
    if (this.busy) return;
    this.busy = true;
    try {
      const names = await readdir(this.dir).catch(() => [] as string[]);
      for (const name of names) if (name.endsWith(".json")) await this.deliver(name.slice(0, -5));
    } finally {
      this.busy = false;
    }
  }

  start() {
    this.timer ??= setInterval(() => void this.retry(), this.everyMs).unref();
    void this.retry();
  }
  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}

/** Results are evidence for a dispute, not a record of who played. Old ones go. */
export async function removeOldResults(dir: string, days: number, now = Date.now()) {
  for (const name of await readdir(dir).catch(() => [] as string[])) {
    if (!name.endsWith(".json")) continue;
    const file = join(dir, name);
    if (now - (await stat(file)).mtimeMs > days * 86_400_000) await rm(file, { force: true });
  }
}

// ---- Analytics ----

const queue: EventMessage[] = [];

/** Sent in small groups. If the website is away, events are dropped rather than piling up. */
export function track<N extends EventName>(event: EventMessage<N>) {
  if (env.internalSecret && queue.length < 500) queue.push(event as EventMessage);
}

export async function flushEvents() {
  if (queue.length === 0) return;
  const batch = queue.splice(0, 200);
  await call("/game/api/internal/events", batch).catch((error: unknown) => log.warn("events_dropped", { count: batch.length, message: String(error) }));
}
