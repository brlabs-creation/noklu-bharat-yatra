import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { LoggedInput } from "@auto-chaos/game-core";
import type { MatchRecord } from "@auto-chaos/shared";
import { log } from "./log";

/** Keeps finished matches. `insert` must be atomic: the first write for a match wins, later ones return false. */
export interface ResultStore {
  insert(record: MatchRecord, inputs: readonly LoggedInput[]): Promise<boolean>;
  get(matchId: string): Promise<MatchRecord | null>;
}

export class MemoryResultStore implements ResultStore {
  readonly records = new Map<string, string>();
  readonly inputs = new Map<string, readonly LoggedInput[]>();

  async insert(record: MatchRecord, inputs: readonly LoggedInput[]) {
    if (this.records.has(record.matchId)) return false;
    this.records.set(record.matchId, JSON.stringify(record));
    this.inputs.set(record.matchId, [...inputs]);
    return true;
  }

  async get(matchId: string) {
    const found = this.records.get(matchId);
    return found ? (JSON.parse(found) as MatchRecord) : null;
  }
}

/** One JSON file per match. The `wx` flag makes the operating system refuse a second write. */
export class FileResultStore implements ResultStore {
  constructor(private readonly dir: string) {}

  private path(matchId: string) {
    if (!/^[\w-]{1,64}$/.test(matchId)) throw new Error("Bad match id");
    return join(this.dir, `${matchId}.json`);
  }

  async insert(record: MatchRecord, inputs: readonly LoggedInput[]) {
    await mkdir(this.dir, { recursive: true });
    try {
      await writeFile(this.path(record.matchId), JSON.stringify({ record, inputs }), { flag: "wx" });
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
      throw error;
    }
  }

  async get(matchId: string) {
    try {
      return (JSON.parse(await readFile(this.path(matchId), "utf8")) as { record: MatchRecord }).record;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
}

type Listener = (record: MatchRecord) => void | Promise<void>;

/**
 * The only way a score leaves a room. The challenge service subscribes with `onFinalized`,
 * and hears about each match exactly once. Nothing a browser sends reaches this class.
 */
export class MatchFinalizer {
  private readonly listeners = new Set<Listener>();

  constructor(private store: ResultStore) {}

  use(store: ResultStore) {
    this.store = store;
  }

  onFinalized(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Safe to call again, for example after a retry: the first stored record always wins and is returned. */
  async finalizeMatch(record: MatchRecord, inputs: readonly LoggedInput[]): Promise<{ record: MatchRecord; created: boolean }> {
    if (!(await this.store.insert(record, inputs))) {
      const stored = await this.store.get(record.matchId);
      if (!stored) throw new Error("A match was refused as a duplicate but is not stored");
      return { record: stored, created: false };
    }
    for (const listener of this.listeners) {
      try {
        await listener(record);
      } catch (error) {
        log.error("finalized_listener_failed", { matchId: record.matchId, message: String(error) });
      }
    }
    return { record, created: true };
  }
}
