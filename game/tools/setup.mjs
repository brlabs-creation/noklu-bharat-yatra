/** Fills in the missing random secret for this computer. Existing values are never changed. Runs before `npm run dev` and `npm run start:all`. */
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const WEB = new URL("../../.env.local", import.meta.url);
const GAME = new URL("../server/.env", import.meta.url);
const read = (file, key) => (existsSync(file) ? (new RegExp(`^${key}=(.+)$`, "m").exec(readFileSync(file, "utf8"))?.[1].trim() ?? "") : "");
const secret = () => randomBytes(32).toString("base64url");
const added = [];
function add(file, key, value) {
  if (process.env[key] || read(file, key)) return;
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  // A later line wins over an earlier empty one.
  appendFileSync(file, `${text && !text.endsWith("\n") ? "\n" : ""}${key}=${value}\n`);
  added.push(key);
}
const shared = read(WEB, "INTERNAL_SECRET") || read(GAME, "INTERNAL_SECRET") || secret();
add(WEB, "INTERNAL_SECRET", shared);
add(GAME, "INTERNAL_SECRET", shared);
if (added.length) console.log("Made local settings in .env.local and game/server/.env");
