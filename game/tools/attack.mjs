/**
 * Tries to cheat and break in, against a LOCAL test copy only. It refuses any other address.
 * Needs the running website and game server with the same INTERNAL_SECRET in this shell,
 * and DATABASE_URL for the database check. Uses made-up data.
 *
 * node game/tools/attack.mjs    BASE_URL=http://localhost:3210  GAME_URL=http://localhost:2567
 */
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { request } from "node:http";
import WebSocket from "ws";

const WEB = process.env.BASE_URL ?? "http://localhost:3000";
const GAME = process.env.GAME_URL ?? "http://localhost:2567";
for (const u of [WEB, GAME]) assert.ok(["localhost", "127.0.0.1"].includes(new URL(u).hostname), "Only for a local test copy");
const { INTERNAL_SECRET = "", DATABASE_URL = "" } = process.env;
assert.ok(INTERNAL_SECRET, "Set INTERNAL_SECRET first");

const hmac = (secret, text) => createHmac("sha256", secret).update(text).digest("base64url");
const sign = (path, body, { secret = INTERNAL_SECRET, time = Date.now(), method = "POST" } = {}) => ({ "x-chaos-time": String(time), "x-chaos-signature": hmac(secret, `${method}\n${path}\n${time}\n${body}`) });
const post = (path, body = "", headers = {}) => fetch(WEB + path, { method: "POST", body, headers, redirect: "manual" });
const internal = (path, data, options) => ((body) => post(path, body, sign(path, body, options)))(JSON.stringify(data));

const rules = /version: "([^"]+)"/.exec(await readFile(new URL("../packages/game-core/src/rules.ts", import.meta.url), "utf8"))[1];
const match = (score = 1234) => ({
  record: {
    matchId: randomUUID(), roomIdHash: "0123456789ab", rulesetVersion: rules, mapId: "highway-fields", seed: "ATTACK", seedSource: "random", startedAt: Date.now() - 70_000, endedAt: Date.now(), crewStatus: "full_crew",
    crew: ["driver", "navigator", "jelly_master", "chaos_manager"].map((role) => ({ role, name: "x", autopilotTicks: 0, reconnects: 0, stats: {} })),
    result: { score, durationMs: 70_000, reason: "destination", stability: 50, objectiveDone: false, stats: {} },
  },
  attempt: null,
});

const tries = {
  async "send a score without the server's signature"() {
    const path = "/game/api/internal/matches";
    const body = JSON.stringify(match(999_999));
    const all = [
      post(path, body),
      post(path, body, sign(path, body, { secret: "guess".repeat(8) })),
      post(path, body, sign(path, body, { time: Date.now() - 6 * 60_000 })),
      post(path, body.replace("999999", "999998"), sign(path, body)),
      post(path, body, sign("/game/api/internal/events", body)),
    ];
    for (const r of await Promise.all(all)) assert.equal(r.status, 401);
    return "no signature, wrong secret, 6 minutes old, changed body, other address: all 401";
  },
  async "deliver a finished match again with a better score"() {
    const data = match(500);
    assert.equal((await internal("/game/api/internal/matches", data)).status, 200);
    data.record.result.score = 9000;
    await internal("/game/api/internal/matches", data);
    const made = await (await internal("/game/api/internal/challenges", { matchId: data.record.matchId, crewName: "Replay" })).json();
    const html = await (await fetch(`${WEB}/game/c/${made.id}`)).text();
    assert.ok(html.includes("500") && !html.includes("9,000"));
    return "the first score stays";
  },
  async "put a script into a crew name"() {
    const data = match(700);
    await internal("/game/api/internal/matches", data);
    const made = await (await internal("/game/api/internal/challenges", { matchId: data.record.matchId, crewName: "<img src=x onerror=1>" })).json();
    assert.ok(made.id);
    const html = await (await fetch(`${WEB}/game/c/${made.id}`)).text();
    assert.ok(!/<img src=x/i.test(html) && html.includes("&lt;img src=x"));
    return "shown as plain text";
  },
  async "guess challenge links"() {
    const codes = await Promise.all(Array.from({ length: 40 }, () => fetch(`${WEB}/game/c/${randomBytes(16).toString("base64url")}`).then((r) => r.text())));
    const odd = await Promise.all(["../../admin", "%00", "a'--", "<script>"].map((x) => fetch(`${WEB}/game/c/${encodeURIComponent(x)}`).then((r) => r.text())));
    assert.ok([...codes, ...odd].every((page) => page.includes("No challenge here") && !page.includes("Beat this crew")));
    return "44 tries, all \"No challenge here\". An ID has 128 random bits";
  },
  async "send server-only and broken analytics"() {
    const send = (x) => post("/game/api/events", typeof x === "string" ? x : JSON.stringify(x)).then((r) => r.status);
    const codes = await Promise.all([send({ name: "match_completed", props: { score: 1 } }), send("{"), send({ name: "landing_view", props: { email: "a@b.c" } }), send({ name: "x' or 1=1--", props: {} })]);
    assert.deepEqual([...new Set(codes)], [400]);
    return "all 400";
  },
  async "fill the server's memory with one huge request"() {
    const target = new URL("/game/api/events", WEB);
    const chunk = Buffer.alloc(1 << 20, 97);
    let sent = 0;
    const status = await new Promise((resolve) => {
      const r = request(target, { method: "POST" }, (res) => (res.resume(), resolve(res.statusCode)));
      r.on("error", () => resolve("cut off"));
      const push = () => {
        while (sent < 60 && !r.destroyed) {
          sent++;
          if (!r.write(chunk)) return void r.once("drain", push);
        }
        r.end();
      };
      push();
    });
    assert.ok(sent < 20, `the server took all ${sent} MB before it answered ${status}`);
    return `stopped after ${sent} MB (${status})`;
  },
  async "look for admin pages"() {
    for (const path of ["/admin", "/game/admin", "/game/api/campaign/live", "/game/api/internal/matches"]) {
      const r = await fetch(WEB + path);
      assert.ok([404, 405].includes(r.status), `${path} answered ${r.status}`);
    }
    return "there are none";
  },
  async "find secrets in the browser files"() {
    const dir = new URL("../../.next/static/", import.meta.url);
    const files = (await readdir(dir, { recursive: true })).filter((f) => /\.(js|css|map)$/.test(f));
    const secret = [INTERNAL_SECRET, DATABASE_URL, "INTERNAL_SECRET", "DATABASE_URL", "RATE_LIMIT_SECRET", "SUPABASE_SECRET_KEY", "service_role"].filter(Boolean);
    let bytes = 0;
    for (const f of files) {
      const text = await readFile(new URL(f.replaceAll("\\", "/"), dir), "utf8");
      bytes += text.length;
      for (const s of secret) assert.ok(!text.includes(s), `${f} holds a secret or its name`);
      assert.ok(!f.endsWith(".map"), "source maps are public");
    }
    assert.ok(files.length > 5);
    return `${files.length} files, ${(bytes / 1024).toFixed(0)} KB, none`;
  },
  async "check the browser protections"() {
    const h = (await fetch(`${WEB}/game`)).headers;
    const csp = h.get("content-security-policy") ?? "";
    for (const part of ["default-src 'self'", "frame-ancestors 'self'", "object-src 'none'", "base-uri 'self'"]) assert.ok(csp.includes(part), part);
    assert.equal(h.get("x-content-type-options"), "nosniff");
    assert.ok(h.get("strict-transport-security"), "no Strict-Transport-Security");
    assert.equal(h.get("x-powered-by"), null);
    assert.equal(h.getSetCookie().length, 0);
    return "policy, no framing, HTTPS only, no cookies on the landing page";
  },
  async "send the game server junk"() {
    const create = await (await fetch(`${GAME}/matchmake/create/crew`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "<b>x</b>\u202e", score: 99999, role: "driver", state: { score: 5 } }) })).json();
    const room = create.roomId ?? create.room.roomId;
    const process_ = create.processId ?? create.room.processId;
    const ws = new WebSocket(`${GAME.replace("http", "ws")}/${process_}/${room}?sessionId=${create.sessionId}`);
    ws.on("error", () => {});
    await new Promise((done) => ws.once("message", done));
    ws.send(randomBytes(200));
    ws.send(randomBytes(9000));
    const code = await new Promise((done) => ws.once("close", done));
    assert.equal(code, 1009);
    const second = await fetch(`${GAME}/matchmake/joinById/${room}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
    assert.ok(second.status >= 400);
    assert.ok((await (await fetch(`${GAME}/healthz`)).json()).ok);
    return "9 KB message cut off (1009), broken JSON refused, server still healthy";
  },
  async "list or guess rooms"() {
    const list = await fetch(`${GAME}/matchmake/crew`).then((r) => r.status);
    assert.ok(list >= 400, `the room list answered ${list}`);
    const codes = [];
    for (let i = 0; i < 45; i++) codes.push((await fetch(`${GAME}/rooms/AAAA${String.fromCharCode(65 + (i % 8))}${2 + (i % 8)}`)).status);
    assert.ok(codes.includes(429) && !codes.includes(200));
    return `no public list, and guesses stop after ${codes.indexOf(429)} a minute. There are 1 billion codes`;
  },
  async "read the tables like Supabase's public API"() {
    if (!DATABASE_URL) return "SKIPPED, no DATABASE_URL";
    const { default: postgres } = await import("postgres");
    const admin = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });
    const name = `attack_${Date.now()}`;
    await admin.unsafe(`create database ${name}`);
    const url = new URL(DATABASE_URL);
    url.pathname = `/${name}`;
    const sql = postgres(url.href, { max: 1, onnotice: () => {} });
    try {
      await sql.unsafe("do $$ begin create role anon nologin; exception when duplicate_object then null; end $$; alter default privileges in schema public grant all on tables to anon; grant usage on schema public to anon");
      const dir = new URL("../migrations/", import.meta.url);
      for (const f of (await readdir(dir)).sort()) await sql.unsafe(await readFile(new URL(f, dir), "utf8"));
      await sql`insert into settings (key, value) values ('challenges_enabled', 'true')`;
      const tables = (await sql`select tablename from pg_tables where schemaname = 'public'`).map((t) => t.tablename);
      await sql.unsafe("set role anon");
      for (const t of tables) assert.equal((await sql.unsafe(`select * from ${t}`)).length, 0, t);
      await assert.rejects(sql`insert into settings (key, value) values ('x', '1')`, /row-level security/);
      assert.equal((await sql`update settings set value = 'false' returning key`).length, 0);
      await sql.unsafe("reset role");
      assert.equal((await sql`select value from settings`)[0].value, true);
      return `${tables.length} tables: nothing to read, add or change, even with full grants`;
    } finally {
      await sql.end();
      await admin.unsafe(`drop database ${name}`);
      await admin.end();
    }
  },
};

let failed = 0;
for (const [name, run] of Object.entries(tries)) {
  try {
    console.log(`held    ${name}: ${await run()}`);
  } catch (error) {
    failed++;
    console.log(`BROKEN  ${name}: ${String(error.message).slice(0, 400)}`);
  }
}
console.log(failed ? `${failed} of ${Object.keys(tries).length} attacks got through` : `all ${Object.keys(tries).length} attacks were stopped`);
process.exitCode = failed ? 1 : 0;
