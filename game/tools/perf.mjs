/**
 * Measures the built game in the installed Chrome: download size, time until you can play, frame times, drawing work and memory.
 * Runs one page at a time, so the pages do not slow each other down. About a minute and a half.
 *
 * node game/tools/perf.mjs    BASE_URL=http://localhost:3210    HEADED=1 shows the window
 */
import { execSync } from "node:child_process";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome", headless: !process.env.HEADED, args: ["--ignore-gpu-blocklist"] });
const LAPTOP = { viewport: { width: 1366, height: 768 } };
const PHONE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const FAST_4G = { latency: 60, down: 9e6 / 8, up: 3e6 / 8 };
const SLOW_4G = { latency: 150, down: 1.6e6 / 8, up: 0.75e6 / 8 };
const kb = (n) => Math.round(n / 1024);

async function open(path, view, { net, cpu = 1 } = {}) {
  const context = await browser.newContext(view);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Performance.enable");
  if (net) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: net.latency, downloadThroughput: net.down, uploadThroughput: net.up });
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  const kinds = new Map();
  const bytes = {};
  cdp.on("Network.responseReceived", (e) => kinds.set(e.requestId, /\.glb/.test(e.response.url) ? "models" : /\.(webp|png|jpg)/.test(e.response.url) ? "pictures" : e.type === "Script" ? "scripts" : e.type === "Font" ? "fonts" : "other"));
  cdp.on("Network.loadingFinished", (e) => {
    const k = kinds.get(e.requestId) ?? "other";
    bytes[k] = (bytes[k] ?? 0) + e.encodedDataLength;
  });
  await page.addInitScript(() => {
    window.__lcp = 0;
    window.__shift = 0;
    new PerformanceObserver((l) => (window.__lcp = l.getEntries().at(-1).startTime)).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__shift += e.value))).observe({ type: "layout-shift", buffered: true });
  });
  const began = Date.now();
  await page.goto(BASE + path, { waitUntil: "load" });
  return { page, cdp, bytes, began, close: () => context.close() };
}
const heap = async (cdp) => {
  await cdp.send("HeapProfiler.collectGarbage");
  const { metrics } = await cdp.send("Performance.getMetrics");
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  return { mb: +(m.JSHeapUsedSize / 2 ** 20).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners };
};
const total = (b) => Object.values(b).reduce((a, x) => a + x, 0);

const landing = {};
for (const [name, view, net, cpu] of [["laptop, no limit", LAPTOP, null, 1], ["phone size, fast 4G, 4x slower CPU", PHONE, FAST_4G, 4], ["phone size, slow 4G, 4x slower CPU", PHONE, SLOW_4G, 4]]) {
  const p = await open("/", view, { net, cpu });
  await p.page.waitForTimeout(1500);
  const seen = await p.page.evaluate(() => ({ lcp: Math.round(window.__lcp), shift: +window.__shift.toFixed(3) }));
  landing[name] = { "KB total": kb(total(p.bytes)), "main picture ms": seen.lcp, "layout shift": seen.shift };
  await p.close();
}
console.log("Landing page");
console.table(landing);

const play = {};
for (const [name, view, net, cpu] of [["laptop, no limit", LAPTOP, null, 1], ["phone size, fast 4G, 4x slower CPU", PHONE, FAST_4G, 4], ["phone size, slow 4G, 4x slower CPU", PHONE, SLOW_4G, 4]]) {
  const p = await open("/game/play?road=CHAOS&dev=1", view, { net, cpu });
  await p.page.getByText("Pick your seat").waitFor({ timeout: 90000 });
  const ready = Date.now() - p.began;
  await p.page.getByText("Driver", { exact: true }).click(); // A phone loads the scene at the first touch.
  await p.page.locator("[data-scene]").waitFor({ timeout: 90000 });
  play[name] = { "seat screen ms": ready, "scene ms": Date.now() - p.began, "KB total": kb(total(p.bytes)), ...Object.fromEntries(Object.entries(p.bytes).map(([k, v]) => [`KB ${k}`, kb(v)])) };
  if (net !== SLOW_4G) {
    const { page, cdp } = p;
    if (name.startsWith("laptop")) console.log("graphics:", await page.evaluate(() => { const gl = document.createElement("canvas").getContext("webgl2"); const x = gl.getExtension("WEBGL_debug_renderer_info"); return gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); }));
    await page.getByText("Driver", { exact: true }).click();
    await page.getByRole("button", { name: "Start the auto" }).click();
    await page.locator("summary").click();
    await page.waitForFunction(() => /playing/.test(document.querySelector("details")?.textContent ?? ""), null, { timeout: 30000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => (window.autoChaosPerf.gaps.length = 0));
    await page.waitForTimeout(10_000);
    const frames = (await page.evaluate(() => window.autoChaosPerf.gaps)).sort((a, b) => a - b);
    const dev = await page.locator("details").textContent();
    const [, draws, tris] = /(\d+) draws · (\d+)k/.exec(dev);
    Object.assign(play[name], { fps: Math.round((frames.length * 1000) / frames.reduce((a, b) => a + b, 0)), "frame ms p95": +frames[Math.floor(frames.length * 0.95)].toFixed(1), "frames over 50 ms": frames.filter((f) => f > 50).length, "draw calls": +draws, "triangles k": +tris, tier: /ms · (\w+?)sharpness/.exec(dev)?.[1], "heap MB": (await heap(cdp)).mb });
  }
  await p.close();
}
console.log("Game page");
console.table(play);

// Leave and enter the game again and again. Memory must level off.
const p = await open("/game/play?road=CHAOS", LAPTOP);
await p.page.getByText("Pick your seat").waitFor({ timeout: 60000 });
const memory = [];
for (let i = 0; i < 6; i++) {
  if (i) {
    await p.page.evaluate(() => history.back());
    await p.page.getByRole("link", { name: /play|crew|start/i }).first().waitFor({ timeout: 20000 });
  } else await p.page.goto(`${BASE}/`);
  await p.page.locator('a[href^="/game/play"]').first().click();
  await p.page.locator("canvas").waitFor({ timeout: 30000 });
  await p.page.waitForTimeout(2500);
  memory.push(await heap(p.cdp));
}
console.log("Entering the game 6 times:", memory.map((m) => `${m.mb} MB, ${m.nodes} nodes, ${m.listeners} listeners`).join(" | "));
if (memory.at(-1).nodes - memory[2].nodes > 60) {
  console.log("PROBLEM: every visit leaves something behind in memory");
  process.exitCode = 1;
}
await browser.close();
console.log("build", execSync("git rev-parse --short HEAD").toString().trim(), new Date().toISOString().slice(0, 10));
