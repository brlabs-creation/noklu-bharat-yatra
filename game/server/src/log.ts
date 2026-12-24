import { createHash } from "node:crypto";
import { env } from "./env";

const LEVELS = ["debug", "info", "warn", "error", "silent"];
type Fields = Record<string, unknown>;

/** Room codes let people in, so logs and records only ever hold a short hash of them. */
export const hashRoom = (roomId: string): string => createHash("sha256").update(roomId).digest("hex").slice(0, 12);

const write = (level: string, event: string, fields: Fields) => {
  if (LEVELS.indexOf(level) < LEVELS.indexOf(env.logLevel)) return;
  process.stdout.write(`${JSON.stringify({ time: new Date().toISOString(), level, event, ...fields })}\n`);
};

/** One JSON object per line. Never pass player names, room codes or addresses. */
export const log = {
  debug: (event: string, fields: Fields = {}) => write("debug", event, fields),
  info: (event: string, fields: Fields = {}) => write("info", event, fields),
  warn: (event: string, fields: Fields = {}) => write("warn", event, fields),
  error: (event: string, fields: Fields = {}) => write("error", event, fields),
};
