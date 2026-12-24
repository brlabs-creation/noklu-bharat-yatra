/**
 * Four separate browsers play one online run: join, claim seats, drive, lose a connection, finish, go again.
 * Start the game first (`npm run build && npm run build:game-server && npm run start:all`), then run `npm run game:crew`.
 * Set BASE_URL to test another address, and SHOTS to a folder to keep pictures.
 */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;
if (SHOTS) await mkdir(SHOTS, { recursive: true });

const SEATS = [
  { name: "Asha", role: "Driver", view: { viewport: { width: 1280, height: 720 } } },
  { name: "Kabir", role: "Navigator", view: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } },
  { name: "Meera", role: "Jelly Master", view: { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true } },
  { name: "Zoya", role: "Chaos Manager", view: { viewport: { width: 1024, height: 768 } } },
];
const problems = [];
const started = Date.now();
const say = (text) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)} s  ${text}`);

const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });

async function enter(seat, path) {
  // A context has its own storage and connections, so each player is a separate session.
  const context = await browser.newContext(seat.view);
  // Four 3D scenes share one graphics chip here, so all use the fastest setting.
  await context.addInitScript(() => localStorage.setItem("auto-chaos:settings", JSON.stringify({ quality: "low", muted: true })));
  await context.addInitScript(() => {
    const Real = window.WebSocket;
    window.WebSocket = class extends Real {
      constructor(url, ...rest) {
        // "Offline" in the browser tools slows down every window of the same browser, so only this page\'s socket is cut.
        super(window.__offline ? "ws://localhost:9/" : url, ...rest);
        window.__dropSocket = () => this.close();
      }
    };
  });
  // Counts how many screen locks are held.
  await context.addInitScript(() => {
    window.__awake = 0;
    if (!navigator.wakeLock) return;
    const ask = navigator.wakeLock.request.bind(navigator.wakeLock);
    navigator.wakeLock.request = async (type) => {
      const lock = await ask(type);
      window.__awake++;
      lock.addEventListener("release", () => window.__awake--);
      return lock;
    };
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(`${seat.name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !page.expectErrors && problems.push(`${seat.name}: ${m.text()}`));
  await page.goto(BASE + path);
  await page.getByLabel("Your name").waitFor({ timeout: 60000 });
  await page.getByLabel("Your name").fill(seat.name);
  return page;
}
async function shot(page, name) {
  if (!SHOTS) return;
  // The developer panel is only here so this script can read positions.
  const hide = await page.addStyleTag({ content: "details { opacity: 0 }" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
  await hide.evaluate((el) => el.remove());
}
const each = (pages, run) => Promise.all(pages.map(run));
const score = async (page) => Number((await page.getByText(/^Score/).first().locator("..").textContent()).replace(/\D/g, ""));

try {
  // ---- Create and join ----
  const host = await enter(SEATS[0], "/game/play?dev=1");
  await shot(host, "menu");
  await host.getByLabel("Got a code").fill("ZZZZZZ");
  host.expectErrors = true;
  await host.getByRole("button", { name: "Join", exact: true }).click();
  await host.getByRole("alert").filter({ hasText: "No auto has that code" }).waitFor();
  assert.equal(await host.getByLabel("Got a code").inputValue(), "ZZZZZZ");
  await shot(host, "join-error");
  await host.getByRole("button", { name: "Make a room" }).click();
  const room = host.getByRole("region", { name: "Crew room" });
  await room.waitFor();
  host.expectErrors = false;
  const code = (await room.locator("p").first().textContent()).trim();
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.match(host.url(), new RegExp(`room=${code}`));
  say(`room ${code} made`);

  const pages = [host, ...(await Promise.all(SEATS.slice(1).map((seat) => enter(seat, `/game/play?room=${code}&dev=1`))))];
  await shot(pages[1], "invited");
  for (const page of pages.slice(1)) await page.getByRole("button", { name: "Join", exact: true }).click();
  await each(pages, (p) => p.getByText("Still choosing:").filter({ hasText: "you" }).waitFor());
  await host.getByText("Pick a seat to get going").waitFor();
  await shot(host, "lobby-choosing");

  const fifth = await enter({ name: "Late", view: {} }, `/game/play?room=${code}`);
  fifth.expectErrors = true;
  await fifth.getByRole("button", { name: "Join", exact: true }).click();
  await fifth.getByRole("alert").filter({ hasText: "full" }).waitFor();
  await fifth.context().close();
  say("four players in, a fifth is refused");

  // ---- Seats and ready ----
  for (const [i, page] of pages.entries()) await page.getByRole("button", { name: new RegExp(`^${SEATS[i].role}`) }).click();
  await each(pages, async (page, i) => {
    await page.getByText(`${SEATS[i].name} (you)`).waitFor();
    for (const [j, other] of SEATS.entries()) if (j !== i) assert.ok(await page.getByRole("button", { name: new RegExp(`^${other.role}\\s*${other.name}`) }).isDisabled());
  });
  assert.ok(await host.getByRole("button", { name: "Start the auto" }).isDisabled());
  for (const page of pages) await page.getByRole("button", { name: "I am ready" }).click();
  await host.getByText("All set. Start when you like.").waitFor();
  await pages[2].getByText("Waiting for Asha to start").waitFor();
  await shot(host, "lobby-ready");
  await shot(pages[2], "lobby-ready-phone");
  // The countdown is short, so the wait for its text begins before the start.
  const briefed = pages[1].getByText(/Navigator:/).waitFor().then(() => shot(pages[1], "countdown"));
  briefed.catch(() => {});
  await host.getByRole("button", { name: "Start the auto" }).click();
  say("everyone ready, started by the host");

  // ---- One shared auto ----
  await each(pages, (p) => p.locator("details", { hasText: "Dev" }).locator("summary").click());
  await briefed;
  await each(pages, (p) => p.getByRole("group", { name: /controls/ }).first().waitFor());
  await each(pages, (p) => p.waitForFunction(() => /s [1-9]\d* ·/.test(document.querySelector("details")?.textContent ?? ""), null, { timeout: 15000 }));

  await host.keyboard.down("ArrowRight");
  await each(pages, (p) => p.waitForFunction(() => Number(/x (-?[\d.]+)/.exec(document.querySelector("details")?.textContent ?? "")?.[1]) > 1, null, { timeout: 6000 }));
  await host.keyboard.up("ArrowRight");
  say("the Driver steers right and all four screens see it");
  await pages[3].keyboard.press("Digit3");
  await each(pages, (p) => p.getByText("Jelly Magnet on").first().waitFor({ timeout: 4000 }));
  say("the Chaos Manager fires the magnet and all four screens see it");
  await pages[1].getByRole("button", { name: "Ping" }).tap();
  await pages[1].getByText(/ahead!|Road looks clear/).first().waitFor({ timeout: 4000 });
  // Powers that are not ready and empty pings are nobody else's business.
  for (const i of [0, 2, 3]) assert.equal(await pages[i].getByText("Road looks clear").count(), 0, `${SEATS[i].name} sees the Navigator's empty ping`);
  // Only the Navigator has the lane map. What they mark is painted on everybody's road.
  for (const [i, p] of pages.entries()) assert.equal(await p.getByRole("group", { name: "Road ahead" }).count(), i === 1 ? 1 : 0);
  await pages[1].getByRole("button", { name: "Mark the left lane" }).tap();
  await each(pages, (p) => p.getByText("Navigator marked the left lane").waitFor({ state: "attached", timeout: 4000 }));
  say("the Navigator marks a lane from their own map and all four screens show it");
  await pages[2].getByRole("button", { name: "Bounce" }).tap();
  await shot(host, "playing");
  await shot(pages[2], "playing-phone");
  await pages[1].getByRole("button", { name: "Test seat ownership" }).click();
  assert.match(await pages[1].locator("details pre").textContent(), /driver: not_role_owner/);

  // ---- Reconnect ----
  const lost = pages[1];
  lost.expectErrors = true;
  await lost.evaluate(() => { window.__offline = true; window.__dropSocket(); });
  await lost.getByRole("alert", { name: "Reconnecting" }).waitFor({ timeout: 20000 });
  await host.getByText("Kabir dropped out. Autopilot is Navigator").waitFor({ timeout: 20000 });
  await shot(lost, "reconnecting");
  await shot(host, "friend-dropped");
  say("the Navigator lost the connection and friends are told");
  await lost.evaluate(() => (window.__offline = false));
  await lost.getByRole("alert", { name: "Reconnecting" }).waitFor({ state: "detached", timeout: 15000 });
  await host.getByText("Kabir dropped out").waitFor({ state: "detached", timeout: 5000 });
  say("the Navigator is back in the same seat");
  await pages[3].reload();
  pages[3].expectErrors = true;
  await pages[3].getByRole("group", { name: "Chaos Manager controls" }).first().waitFor({ timeout: 20000 });
  say("the Chaos Manager reloaded the page and is back in the match");

  // ---- Finish ----
  await each(pages, (p) => p.getByRole("dialog", { name: "Results" }).waitFor({ timeout: 110000 }));
  const scores = await each(pages, score);
  assert.equal(new Set(scores).size, 1, `scores differ: ${scores}`);
  for (const { name } of SEATS) await each(pages, (p) => p.getByRole("dialog").getByText(name).waitFor());
  say(`finished, all four screens show ${scores[0]}`);
  await host.waitForTimeout(600);
  await shot(host, "results");
  await shot(pages[1], "results-phone");

  // ---- Again ----
  await host.getByRole("button", { name: "Go again" }).click();
  await pages[2].getByText("1 of 4 want another road").waitFor();
  for (const page of pages.slice(1)) await page.getByRole("button", { name: "Go again" }).click();
  await host.getByText("All set. Start when you like.").waitFor();
  await pages[2].getByRole("button", { name: "Leave" }).click();
  await pages[2].getByRole("button", { name: "Make a room" }).waitFor();
  await host.getByText("3 of 4 here").waitFor();
  say("back in the lobby on a new road, and one player left cleanly");

  // ---- Three friends and autopilot ----
  await pages[1].getByRole("button", { name: "Not ready" }).waitFor();
  assert.ok(await host.getByRole("button", { name: "Start the auto" }).isDisabled());
  assert.equal(await pages[1].getByLabel("Fill empty seats").count(), 0, "only the host may fill seats");
  await host.getByLabel("Fill empty seats").click();
  await pages[1].getByText("this run cannot become a challenge").waitFor();
  await host.getByText("All set. Start when you like.").waitFor();
  await host.getByRole("button", { name: "Start the auto" }).click();
  await host.getByRole("group", { name: "Driver controls" }).first().waitFor({ timeout: 10000 });
  await host.waitForFunction(() => window.__awake === 1, null, { timeout: 5000 });
  say("three friends start with autopilot as the Jelly Master, and the screen stays awake");
} catch (error) {
  problems.push(error.stack);
  if (SHOTS) for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: `${SHOTS}/failed-${i}.png` }).catch(() => {});
}
await browser.close();
if (problems.length) {
  console.log("PROBLEMS\n" + [...new Set(problems)].join("\n"));
  process.exitCode = 1;
} else say("all checks passed");
