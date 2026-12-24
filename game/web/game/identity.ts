import { NAME_MAX, cleanName, isLook, type Look } from "@auto-chaos/shared";
import type { Role } from "@auto-chaos/game-core";

/** Who this guest is, kept only in this browser. There is no account. */
const read = (key: string) => {
  try {
    return localStorage.getItem(`auto-chaos:${key}`);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(`auto-chaos:${key}`, value);
  } catch {}
};

export const identity = {
  get name() {
    return cleanName(read("name"), NAME_MAX);
  },
  set name(value: string) {
    write("name", cleanName(value));
  },
  get look(): Look {
    const saved = read("look");
    return isLook(saved) ? saved : "none";
  },
  set look(value: Look) {
    write("look", value);
  },
  /** Seats this guest has practised in "How to play". */
  get learned(): string[] {
    return (read("learned") ?? "").split(",").filter(Boolean);
  },
  learn(role: Role) {
    write("learned", [...new Set([...this.learned, role])].join(","));
  },
};
