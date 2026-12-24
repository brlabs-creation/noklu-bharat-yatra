/**
 * Fails when a shipped file has no credit line, or a production package has a licence nobody has looked at.
 * `node game/tools/asset-audit.mjs --write` also refreshes the package table in THIRD_PARTY_NOTICES.md.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FILES = /\.(glb|gltf|bin|webp|avif|png|jpe?g|gif|svg|woff2?|ttf|otf|mp3|ogg|wav|m4a|hdr|exr|ktx2)$/i;
/** Licences that allow commercial use. LGPL is for sharp's separate image library, which stays a replaceable file. */
const FINE = new Set(["MIT", "ISC", "Zlib", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "Unlicense", "CC0-1.0", "OFL-1.1", "BlueOak-1.0.0", "Python-2.0", "CC-BY-4.0", "MPL-2.0", "LGPL-3.0-or-later", "Apache-2.0 AND LGPL-3.0-or-later", "Apache-2.0 AND LGPL-3.0-or-later AND MIT", "(MIT OR CC0-1.0)", "(MIT OR Apache-2.0)", "MIT OR Apache-2.0", "(MIT AND Zlib)", "(BSD-2-Clause OR MIT OR Apache-2.0)", "(MIT OR WTFPL)"]);
/** No licence in package.json, but the package ships an MIT licence file (read on 24 Dec 2026). */
const READ_BY_HAND = { "webgl-constants@1.1.1": "MIT" };
const problems = [];

const csv = readFileSync("game/licenses/ASSET_CREDITS.csv", "utf8").trim().split("\n").slice(1).map((l) => l.trim().split(","));
for (const row of csv) if (row.length !== 11) problems.push(`credit line has ${row.length} fields, not 11: ${row[0]}`);
const credited = new Set(csv.map((r) => r[1]));
const shipped = execFileSync("git", ["ls-files", "-c", "-o", "--exclude-standard", "game", "public/game", "src/app/(game)"], { encoding: "utf8" }).split("\n").filter((f) => FILES.test(f) && existsSync(f));
for (const f of shipped) if (!credited.has(f)) problems.push(`no credit for ${f}`);
for (const f of credited) if (/^(public|src|game)\//.test(f) && !existsSync(f)) problems.push(`credit for a missing file: ${f}`);

const lock = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
const counts = {};
for (const [path, p] of Object.entries(lock)) {
  if (!path.includes("node_modules/") || p.link || p.dev || p.devOptional) continue;
  const licence = p.license ?? READ_BY_HAND[`${path.split("node_modules/").at(-1)}@${p.version}`] ?? "none stated";
  counts[licence] = (counts[licence] ?? 0) + 1;
  if (!FINE.has(licence)) problems.push(`${path.split("node_modules/").at(-1)} ${p.version}: licence "${licence}" needs a look`);
}

const direct = new Set();
for (const w of [".", "game/server", "game/packages/shared", "game/packages/game-core"]) for (const d of Object.keys(JSON.parse(readFileSync(`${w}/package.json`, "utf8")).dependencies ?? {})) if (!d.startsWith("@auto-chaos/")) direct.add(d);
const table = [...direct].sort().map((d) => `| ${d} | ${lock[`node_modules/${d}`].version} | ${lock[`node_modules/${d}`].license} | https://www.npmjs.com/package/${d} |`).join("\n");
const NOTICES = "game/licenses/THIRD_PARTY_NOTICES.md";
const text = readFileSync(NOTICES, "utf8");
const next = text.replace(/(\| --- \| --- \| --- \| --- \|\r?\n)(\|.*\r?\n)+/, (_, head) => `${head}${table}\n`);
if (process.argv.includes("--write")) writeFileSync(NOTICES, next);
else if (next.replace(/\r/g, "") !== text.replace(/\r/g, "")) problems.push("THIRD_PARTY_NOTICES.md is out of date. Run: node game/tools/asset-audit.mjs --write");

console.log(`${shipped.length} shipped files, ${Object.values(counts).reduce((a, b) => a + b, 0)} production packages`);
console.log(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([l, n]) => `  ${String(n).padStart(4)}  ${l}`).join("\n"));
if (problems.length) {
  console.log("PROBLEMS\n" + problems.join("\n"));
  process.exitCode = 1;
} else console.log("all credited");
