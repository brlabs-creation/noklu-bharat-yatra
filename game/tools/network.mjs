/**
 * Walks through what a player sees when online play goes wrong: no server, a full or driving crew, a taken seat,
 * a host who leaves, and a seat that could not be held.
 * Start the game first (`npm run build && npm run build:game-server && npm run start:all`), then run `npm run game:network`. Same settings as crew.mjs.
 */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const ROLES = ["Driver", "Navigator", "Jelly Master", "Chaos Manager"];
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const crashes = [];

async function open(path = "/game/play", view = { viewport: { width: 844, height: 390 } }) {
  const context = await browser.newContext(view);
  await context.addInitScript(() => {
    localStorage.setItem("auto-chaos:settings", JSON.stringify({ quality: "low", muted: true }));
    const Real = window.WebSocket;
    window.WebSocket = class extends Real {
      constructor(url, ...rest) {
        // "Offline" in the browser tools slows down every window of the same browser, so only this page\'s socket is cut.
        super(window.__offline ? "ws://localhost:9/" : url, ...rest);
        window.__dropSocket = () => this.close();
      }
    };
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => crashes.push(e.message));
  await page.goto(BASE + path);
  await page.getByLabel("Your name").waitFor({ timeout: 40000 });
  return page;
}
const shot = async (page, name) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const button = (page, name) => page.getByRole("button", { name });
const alert = (page, text) => page.getByRole("alert").filter({ hasText: text }).waitFor({ timeout: 25000 });

async function make(name, view) {
  const page = await open("/game/play", view);
  await page.getByLabel("Your name").fill(name);
  await button(page, "Make a room").click();
  const code = (await page.getByRole("region", { name: "Crew room" }).locator("p").first().textContent()).trim();
  return { page, code };
}
async function join(code, name, view) {
  const page = await open(`/game/play?room=${code}`, view);
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Join", exact: true }).click();
  return page;
}
const sit = (page, role) => button(page, new RegExp(`^${role}`)).click();

const checks = {
  async "no server: says so and lets you try again"() {
    const page = await open();
    await page.route(/:2567\//, (route) => route.abort());
    await button(page, "Make a room").click();
    await alert(page, "did not answer");
    await shot(page, "no-server");
    await page.unroute(/:2567\//);
    await button(page, "Make a room").click();
    await page.getByRole("region", { name: "Crew room" }).waitFor();
  },

  async "slow server: shows it is connecting and can be cancelled"() {
    const page = await open();
    await page.route(/:2567\//, async (route) => {
      await new Promise((done) => setTimeout(done, 2500));
      await route.continue().catch(() => {});
    });
    await button(page, "Make a room").click();
    await page.getByText("Finding your auto").waitFor();
    await shot(page, "connecting");
    await button(page, "Cancel").click();
    await button(page, "Make a room").waitFor();
    await page.waitForTimeout(3000);
    assert.equal(await page.getByRole("region", { name: "Crew room" }).count(), 0, "a cancelled join still opened the room");
  },

  async "phone lobby: a taken seat is locked, and the host role moves on"() {
    const { page: host, code } = await make("Asha", PHONE);
    const friend = await join(code, "Kabir", PHONE);
    await sit(host, "Driver");
    await friend.getByText("Asha", { exact: true }).waitFor();
    assert.ok(await button(friend, /^Driver/).isDisabled());
    await sit(friend, "Navigator");
    await host.getByText("Kabir", { exact: true }).waitFor();
    await button(friend, "I am ready").click();
    await friend.getByText("2 of 4 here").waitFor();
    await shot(friend, "lobby-upright");
    // A quick drop in the lobby comes back by itself.
    await host.evaluate(() => window.__dropSocket());
    await host.getByRole("alert", { name: "Reconnecting" }).waitFor();
    await host.getByRole("alert", { name: "Reconnecting" }).waitFor({ state: "detached" });
    await host.getByText("Asha (you)").waitFor();
    await host.getByRole("button", { name: "Leave", exact: true }).click();
    await friend.getByText("Host: you").waitFor();
    await button(friend, /^Driver.*Free seat/).waitFor();
  },

  async "a seat that cannot be held: autopilot takes over, both sides are told"() {
    const { page: host, code } = await make("Asha");
    const pages = [host, ...(await Promise.all([1, 2, 3].map((i) => join(code, `Friend ${i}`, i === 1 ? PHONE : undefined))))];
    for (const [i, page] of pages.entries()) await sit(page, ROLES[i]);
    for (const page of pages) await button(page, "I am ready").click();
    await button(host, "Start the auto").click();

    const late = await join(code, "Late");
    await alert(late, "already left");
    await shot(late, "already-driving");
    await late.context().close();

    // An upright phone cannot play, so autopilot covers its seat until the phone is turned.
    const covered = host.getByText("Friend 1 is away. Autopilot is Navigator");
    await pages[1].getByText("your crew is already moving").waitFor();
    await host.getByRole("group", { name: /controls/ }).first().waitFor({ timeout: 10000 });
    // Slowly, so the run lasts longer than a lost seat is held.
    await host.keyboard.down("ArrowDown");
    // Someone who drops out during the countdown sends everyone back to the lobby, so wait for the road.
    await host.waitForTimeout(4000);
    const lost = pages[2];
    await lost.evaluate(() => { window.__offline = true; window.__dropSocket(); });
    await lost.getByRole("alert", { name: "Reconnecting" }).waitFor();
    await covered.waitFor({ timeout: 6000 });
    await pages[1].getByText("Autopilot is holding your seat").waitFor({ timeout: 2000 });
    await shot(pages[1], "turn-phone");
    await pages[1].setViewportSize({ width: 844, height: 390 });
    await covered.waitFor({ state: "detached", timeout: 5000 });
    await pages[1].getByRole("group", { name: "Navigator controls" }).first().waitFor();
    await pages[1].setViewportSize(PHONE.viewport);
    await covered.waitFor({ timeout: 6000 });
    await button(pages[1], "Play upright anyway").click();
    await covered.waitFor({ state: "detached", timeout: 5000 });
    await pages[1].getByRole("group", { name: /controls/ }).first().waitFor({ timeout: 10000 });
    await shot(pages[1], "playing-upright");

    await host.keyboard.press("Escape");
    await host.getByText("The auto is still moving").waitFor();
    await shot(host, "online-menu");
    await button(host, "Back to the auto").click();

    await alert(lost, "You lost the crew");
    await shot(lost, "seat-lost");
    await host.getByText("Friend 2 left. Autopilot is Jelly Master").waitFor({ timeout: 20000 });
    await shot(host, "friend-left");
    await lost.evaluate(() => (window.__offline = false));
    // Late retries must not bring the old "Connection lost" screen back.
    await lost.waitForTimeout(2500);
    await button(lost, "Back to the start").click();
    await button(lost, "Make a room").waitFor();

    await button(pages[3], "Menu").click();
    await button(pages[3], "Leave the crew").click();
    await button(pages[3], "Make a room").waitFor();
    await host.getByText("Friend 3 left. Autopilot is Chaos Manager").waitFor();
  },
};

let failed = 0;
// Side by side: the four-player check draws four games, the others one or two for a moment.
await Promise.all(
  Object.entries(checks).map(async ([name, run]) => {
    const at = Date.now();
    try {
      await run();
      console.log(`ok    ${name} (${((Date.now() - at) / 1000).toFixed(0)} s)`);
    } catch (error) {
      failed++;
      console.log(`FAIL  ${name}\n      ${error.stack.split("\n").slice(0, 14).join("\n      ")}`);
    }
  }),
);
if (failed && SHOTS) for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: `${SHOTS}/failed-${i}.png` }).catch(() => {});
await browser.close();
if (crashes.length) console.log("Page errors:\n" + [...new Set(crashes)].join("\n"));
process.exitCode = failed || crashes.length ? 1 : 0;
