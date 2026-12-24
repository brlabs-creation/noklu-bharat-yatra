/**
 * What a weak phone would feel, measured on this computer in two parts. About a minute.
 *
 * 1. Frames: a practice run at 844x390 with the processor 6 times slower. Ten seconds after the countdown.
 * 2. Menu: how long until "Make a room" can be pressed on /play, on a laptop and on a made-up weak phone:
 * 390x844, processor 4 times slower, 1.6 Mbps, 150 ms delay. Middle value of three runs each.
 *
 * node game/tools/weak-phone.mjs    BASE_URL=http://localhost:3210    RUNS=3    ONLY=menu or ONLY=frames
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const RUNS = Number(process.env.RUNS) || 3;
const ONLY = process.env.ONLY;
const PHONE = { deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });

async function once(weak) {
  const context = await browser.newContext(weak ? { viewport: { width: 390, height: 844 }, ...PHONE } : { viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (weak) {
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const began = Date.now();
  await page.goto(`${BASE}/game/play`, { waitUntil: "commit" });
  const button = page.getByRole("button", { name: "Make a room" });
  await button.waitFor({ timeout: 60000 });
  // Seen is not enough. A trial click also needs the button to be uncovered, enabled and standing still.
  await button.click({ trial: true, timeout: 60000 });
  const menu = Date.now() - began;
  await context.close();
  return menu;
}
const middle = (v) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];

async function frames() {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, ...PHONE });
  const page = await context.newPage();
  await page.goto(`${BASE}/game/play?road=CHAOS&dev=1`);
  await page.getByText("Driver", { exact: true }).click(); // A phone loads the scene at the first touch.
  await page.locator("[data-scene]").waitFor({ timeout: 60000 });
  await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await page.getByText("Driver", { exact: true }).click();
  await page.getByRole("button", { name: "Start the auto" }).click();
  await page.locator("summary").click();
  await page.waitForFunction(() => /playing/.test(document.querySelector("details")?.textContent ?? ""), null, { timeout: 60000 });
  await page.waitForTimeout(6000); // Time for the automatic quality to settle.
  await page.evaluate(() => (window.autoChaosPerf.gaps.length = 0));
  await page.waitForTimeout(10_000);
  const gaps = await page.evaluate(() => window.autoChaosPerf.gaps);
  const dev = await page.locator("details").textContent();
  const canvas = await page.evaluate(() => { const c = document.querySelector("canvas"); return `${c.width}x${c.height}`; });
  await context.close();
  const sorted = [...gaps].sort((a, b) => a - b);
  return { fps: +((gaps.length * 1000) / gaps.reduce((a, b) => a + b, 0)).toFixed(1), "p95 ms": +sorted[Math.floor(gaps.length * 0.95)].toFixed(1), "work ms": +/work ([\d.]+)/.exec(dev)[1], tier: /ms · (\w+?)sharpness/.exec(dev)?.[1], sharpness: /sharpness ((?:0\.75|1\.25|1\.75|1\.5|1|2)(?:, even 30)?)/.exec(dev)?.[1], draws: +/(\d{2,3}) draws/.exec(dev)[1], "triangles k": +/(\d+)k tri/.exec(dev)[1], picture: canvas };
}
if (ONLY !== "menu") {
  console.log("Run with the processor 6 times slower, 844x390");
  const all = [];
  for (let i = 0; i < RUNS; i++) all.push(await frames());
  console.table(all);
  console.log(`Middle run: ${middle(all.map((r) => r.fps))} frames a second`);
}
const table = {};
if (ONLY !== "frames") for (const [name, weak] of [["laptop", false], ["weak phone (simulated)", true]]) {
  const all = [];
  for (let i = 0; i < RUNS; i++) all.push(await once(weak));
  table[name] = { "menu ready ms": middle([...all]), runs: all.join(", ") };
}
if (ONLY !== "frames") console.table(table);
await browser.close();
