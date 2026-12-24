import { isPlace, RULES } from "@auto-chaos/game-core";
import { useSyncExternalStore } from "react";

/** What this browser has done in each place. It never leaves the device. */
export type Stamp = { /** Highest score alone, under the rules named here. Other rules start over. */ best: number; rules: string; arrived: boolean; mission: boolean };
export type Passport = Record<string, Stamp>;

const KEY = "auto-chaos:passport";
const EMPTY: Passport = {};
let cache: Passport | null = null;
const listeners = new Set<() => void>();

function read(): Passport {
  if (cache) return cache;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    cache = Object.fromEntries(Object.entries((raw ?? {}) as Record<string, Partial<Stamp>>).filter(([id]) => isPlace(id)).map(([id, s]) => [id, { best: s.rules === RULES.version ? Number(s.best) || 0 : 0, rules: RULES.version, arrived: s.arrived === true, mission: s.mission === true }]));
  } catch {
    cache = {};
  }
  return cache;
}

/** Adds a finished run and says what is new about it. */
export function stamp(place: string, run: Omit<Stamp, "rules">): { newStamp: boolean; newBest: boolean } {
  const all = read();
  const old = all[place];
  cache = { ...all, [place]: { best: Math.max(old?.best ?? 0, run.best), rules: RULES.version, arrived: run.arrived || (old?.arrived ?? false), mission: run.mission || (old?.mission ?? false) } };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
  listeners.forEach((l) => l());
  return { newStamp: run.arrived && !old?.arrived, newBest: run.best > (old?.best ?? 0) };
}

export const usePassport = (): Passport =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    read,
    () => EMPTY,
  );
