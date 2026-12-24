/**
 * Breaks things around the built game and checks that players get an answer, never a blank page:
 * no database, missing 3D files, a slow line, a hidden tab, and a game server that dies in the middle of a run.
 * Starts its own website and game server on ports 3212 and 2661. Build both first.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@colyseus/sdk";
import { chromium } from "playwright";

const root = join(import.meta.dirname, "../..");
const WEB = "http://localhost:3212";
const GAME = "http://localhost:2661";
const data = await mkdtemp(join(tmpdir(), "auto-chaos-fail-"));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const children = new Set();

async function run(args, cwd, env, health) {
  const child = spawn(process.execPath, args, { cwd: join(root, cwd), env: { ...process.env, NODE_ENV: "production", ...env }, stdio: "ignore" });
  children.add(child);
  for (let i = 0; !(await fetch(health).then(() => true, () => false)); i++) {
    if (i > 150) throw new Error(`${health} never answered`);
    await wait(100);
  }
  return child;
}
const stop = async (child) => {
  if (child.exitCode === null && child.signalCode === null) {
    child.kill();
    await new Promise((done) => child.once("exit", done));
  }
  children.delete(child);
};
const website = () => run([join(root, "node_modules/next/dist/bin/next"), "start", "-p", "3212"], ".", { DATABASE_URL: "postgres://nobody:nothing@127.0.0.1:1/none" }, `${WEB}/game/privacy`);
const gameServer = () => run(["dist/index.js"], "game/server", { NODE_ENV: "development", PORT: "2661", DATA_DIR: data, INTERNAL_SECRET: "", LOG_LEVEL: "error" }, `${GAME}/healthz`);

const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
async function open(prepare) {
  // The page looks for a game server on port 2567. This sends it to ours, which its own security policy would refuse.
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, bypassCSP: true });
  await context.addInitScript(() => {
    localStorage.setItem("auto-chaos:settings", JSON.stringify({ quality: "low", muted: true }));
    const Real = window.WebSocket;
    window.WebSocket = class extends Real {
      constructor(url, ...rest) {
        super(String(url).replace(":2567", ":2661"), ...rest);
      }
    };
  });
  await context.route(/:2567\//, (route) => route.continue({ url: route.request().url().replace(":2567", ":2661") }));
  const page = await context.newPage();
  page.crashes = [];
  page.on("pageerror", (e) => page.crashes.push(e.message));
  await prepare?.(page);
  return page;
}

const checks = {
  async "no database: every page opens, and the health check says so"() {
    const health = await fetch(`${WEB}/game/api/health`);
    assert.equal(health.status, 503);
    const told = [];
    for (const path of ["/", "/game", "/game/play", "/game/explore", `/game/c/${"a".repeat(22)}`, "/game/privacy"]) {
      const began = Date.now();
      const r = await fetch(WEB + path);
      const html = await r.text();
      assert.equal(r.status, 200, path);
      assert.ok(!/ECONNREFUSED|127\.0\.0\.1|postgres/i.test(html), `${path} tells visitors about the database`);
      told.push(`${path.slice(0, 12)} ${Date.now() - began} ms`);
    }
    const event = await fetch(`${WEB}/game/api/events`, { method: "POST", body: JSON.stringify({ name: "landing_view", props: {} }) });
    assert.ok([204, 400].includes(event.status), `events answered ${event.status}`);
    return told.join(", ");
  },

  async "3D files missing: says so and offers another try"() {
    const page = await open((p) => p.route(/\.glb/, (route) => route.abort()));
    await page.goto(`${WEB}/game/play?road=CHAOS`);
    await page.getByRole("alert").filter({ hasText: "did not load" }).waitFor({ timeout: 30000 });
    await page.unroute(/\.glb/);
    await page.getByRole("button", { name: /try again|reload/i }).click();
    await page.getByText("Pick your seat").waitFor({ timeout: 40000 });
    return "message, then a working game after the button";
  },

  async "slow line: something to read within 3 seconds, never an empty canvas"() {
    const page = await open(async (p) => {
      const cdp = await p.context().newCDPSession(p);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: 90_000, uploadThroughput: 40_000 });
    });
    const began = Date.now();
    await page.goto(`${WEB}/game/play?road=CHAOS`, { waitUntil: "commit" });
    await page.waitForFunction(() => (document.body?.innerText ?? "").trim().length > 10, null, { timeout: 30000 });
    const words = Date.now() - began;
    const text = (await page.locator("body").innerText()).trim().replace(/\s+/g, " ").slice(0, 60);
    assert.ok(words < 3000, `${words} ms until the first words`);
    await page.getByText("Pick your seat").waitFor({ timeout: 60000 });
    return `first words after ${words} ms ("${text}"), ready after ${((Date.now() - began) / 1000).toFixed(1)} s at 90 KB/s`;
  },

  async "hidden tab: a practice run waits"() {
    const page = await open();
    await page.goto(`${WEB}/game/play?road=CHAOS&dev=1`);
    await page.getByText("Pick your seat").waitFor({ timeout: 40000 });
    await page.getByText("Driver", { exact: true }).click();
    await page.getByRole("button", { name: "Start the auto" }).click();
    await page.locator("summary").click();
    await page.waitForFunction(() => /playing/.test(document.querySelector("details")?.textContent ?? ""), null, { timeout: 15000 });
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.getByRole("dialog", { name: "Paused" }).waitFor({ timeout: 5000 });
    return "paused by itself";
  },

  async "the game server dies in the middle of a run"() {
    let server = await gameServer();
    const page = await open();
    await page.goto(`${WEB}/game/play`);
    await page.getByLabel("Your name").waitFor({ timeout: 40000 });
    await page.getByRole("button", { name: "Make a room" }).click();
    const code = (await page.getByRole("region", { name: "Crew room" }).locator("p").first().textContent()).trim();
    await page.getByRole("button", { name: /^Driver/ }).click();
    for (const role of ["navigator", "jelly_master", "chaos_manager"]) {
      const room = await new Client(GAME).joinById(code, {});
      room.reconnection.enabled = false;
      room.onMessage("match_event", () => {});
      room.onError(() => {});
      await room.request("claim_role", { role });
      await room.request("ready", { ready: true });
    }
    await page.getByRole("button", { name: "I am ready" }).click();
    await page.getByRole("button", { name: "Start the auto" }).click();
    await page.getByRole("button", { name: "Menu" }).waitFor({ timeout: 20000 });
    await wait(5000);
    await stop(server);
    const began = Date.now();
    await page.getByText(/connection|reconnect|server/i).first().waitFor({ timeout: 5000 });
    const told = Date.now() - began;
    await page.getByRole("button", { name: "Back to the start" }).waitFor({ timeout: 40000 });
    const back = Math.round((Date.now() - began) / 1000);
    await page.getByRole("button", { name: "Back to the start" }).click();
    await page.getByLabel("Your name").waitFor({ timeout: 10000 });
    server = await gameServer();
    await page.getByRole("button", { name: "Make a room" }).click();
    await page.getByRole("region", { name: "Crew room" }).waitFor({ timeout: 15000 });
    assert.deepEqual(page.crashes, []);
    await stop(server);
    return `told after ${told} ms, sure it is lost after ${back} s, and a new room works. The run itself is lost`;
  },
};

let failed = 0;
try {
  await website();
  await Promise.all(
    Object.entries(checks).map(async ([name, check]) => {
      try {
        console.log(`ok    ${name}: ${await check()}`);
      } catch (error) {
        failed++;
        console.log(`FAIL  ${name}: ${String(error.message).slice(0, 700)}`);
      }
    }),
  );
} finally {
  await browser.close();
  for (const child of [...children]) await stop(child);
  await rm(data, { recursive: true, force: true }).catch(() => {});
}
process.exit(failed ? 1 : 0);
