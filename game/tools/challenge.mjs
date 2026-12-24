/**
 * The whole challenge loop in four separate browsers: play, make a challenge, open the link, play it again, compare, share.
 * Also tries to cheat.
 *
 * Start the game first, then run `npm run game:challenge`. BASE_URL picks the address, SHOTS a folder for pictures.
 * INTERNAL_SECRET turns on the old-rules check, and DATABASE_URL (a test database) the expiry and take-down checks.
 */
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";
import postgres from "postgres";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const { SHOTS, INTERNAL_SECRET, DATABASE_URL } = process.env;
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(BASE)) throw new Error("This test makes challenges, so it only runs against this computer.");
if (SHOTS) await mkdir(SHOTS, { recursive: true });

const RULES = /version: "([^"]+)"/.exec(await readFile(new URL("../packages/game-core/src/rules.ts", import.meta.url), "utf8"))[1];
const ROLES = ["Driver", "Navigator", "Jelly Master", "Chaos Manager"];
const VIEWS = [{ viewport: { width: 1280, height: 720 } }, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true }, { viewport: { width: 1024, height: 768 } }];
const problems = [];
const started = Date.now();
const say = (text) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)} s  ${text}`);
const num = (text) => Number(text.replace(/\D/g, ""));
const each = (list, run) => Promise.all(list.map(run));
const shot = (page, name, fullPage = false) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });

const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
async function person(view = VIEWS[0]) {
  const context = await browser.newContext(view);
  await context.addInitScript(() => localStorage.setItem("auto-chaos:settings", JSON.stringify({ quality: "low", muted: true })));
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && !page.expectErrors && problems.push(m.text()));
  return page;
}

/** Four people get into a room and drive. `play` may press things during the run. */
async function run(pages, crew, open, play, leaveEarly = false) {
  const [host, ...friends] = pages;
  await open(host);
  await host.getByLabel("Your name").fill(crew);
  await host.getByRole("radio", { name: "Party hat" }).check({ force: true });
  await host.getByRole("button", { name: "Make a room" }).click();
  await host.getByRole("region", { name: "Crew room" }).waitFor({ timeout: 20000 });
  const code = /room=([A-Z0-9]{6})/.exec(host.url())[1];
  await each(friends, async (p, i) => {
    await p.goto(`${BASE}/game/play?room=${code}`);
    await p.getByLabel("Your name").fill(`Friend ${i + 1}`);
    await p.getByRole("button", { name: "Join", exact: true }).click();
    await p.getByRole("region", { name: "Crew room" }).waitFor({ timeout: 20000 });
  });
  await host.getByRole("button", { name: "Rename crew" }).click();
  await host.getByLabel(/^Crew name/).fill("chutiya gang");
  host.expectErrors = true;
  await host.getByRole("button", { name: "Save" }).click();
  await host.getByText("Pick a kinder name").waitFor();
  host.expectErrors = false;
  await host.getByLabel(/^Crew name/).fill(crew);
  await host.getByRole("button", { name: "Save" }).click();
  await each(pages, (p) => p.getByText(new RegExp(`^(Crew name: )?${crew}$`)).first().waitFor());
  await drive(pages, play, leaveEarly);
  return code;
}
async function drive(pages, play, leaveEarly = false) {
  // After "Go again" everyone keeps their seat and is ready at once.
  for (const [i, p] of pages.entries()) {
    await p.getByRole("region", { name: "Crew room" }).waitFor();
    if (!(await p.getByRole("button", { name: new RegExp(`^${ROLES[i]}.*\\(you\\)`) }).count())) await p.getByRole("button", { name: new RegExp(`^${ROLES[i]}`) }).click();
  }
  await each(pages, async (p) => {
    const ready = p.getByRole("button", { name: "I am ready" });
    // It says "Loading" until the scene is there, so wait for it unless the seat is ready already.
    if (!(await p.getByRole("button", { name: "Not ready" }).count())) await ready.click();
  });
  await pages[0].getByText("All set. Start when you like.").waitFor();
  await pages[0].getByRole("button", { name: "Start the auto" }).click();
  await each(pages, (p) => p.getByRole("group", { name: /controls/ }).first().waitFor({ timeout: 15000 }));
  if (leaveEarly) return pages[0].waitForTimeout(4500);
  const stop = play?.(pages);
  await each(pages, (p) => p.getByRole("dialog", { name: "Results" }).waitFor({ timeout: 110000 }));
  stop?.();
}
const score = async (p) => num(await p.getByRole("dialog").getByText(/^Score/).first().locator("..").textContent());

/** Keeps the jelly upright and grabs drops, so the score differs from a crew that does nothing. */
const tryHard = (pages) => {
  let on = true;
  const loop = async () => {
    while (on) {
      await pages[3].keyboard.press("Digit3").catch(() => {});
      await pages[2].keyboard.press("ArrowUp").catch(() => {});
      await pages[0].keyboard.press("ArrowDown", { delay: 300 }).catch(() => {});
      await pages[0].waitForTimeout(1200);
    }
  };
  void loop();
  return () => (on = false);
};

/** The headline and the main button must be on screen without scrolling, and nothing may cover them. */
const inSight = (p, state) =>
  p.waitForTimeout(700).then(async () => {
    const hidden = await p.getByRole("dialog", { name: "Results" }).evaluate((dialog) =>
      [dialog.querySelector("h2"), [...dialog.querySelectorAll(".btn-main")].find((b) => b.getClientRects().length)].flatMap((el) => {
        if (!el) return ["no element"];
        const r = el.getBoundingClientRect();
        const seen = [r.top + 3, r.bottom - 3].every((y) => el.contains(document.elementFromPoint(r.left + 12, y)));
        return seen ? [] : [`"${el.textContent}" (${Math.round(r.top)} to ${Math.round(r.bottom)})`];
      }),
    );
    if (hidden.length) problems.push(`Results ${state} at ${p.viewportSize().width}x${p.viewportSize().height}: ${hidden.join(" and ")} not in sight`);
  });

const signed = async (path, body) => {
  const text = JSON.stringify(body);
  const time = String(Date.now());
  return fetch(BASE + path, { method: "POST", body: text, headers: { "x-chaos-time": time, "x-chaos-signature": createHmac("sha256", INTERNAL_SECRET).update(`POST\n${path}\n${time}\n${text}`).digest("base64url") } });
};

async function challengeLoop() {
  const pages = await each(VIEWS, person);
  const [host] = pages;
  // Nobody touches anything in this run. On this road the auto still picks up some points before the jelly falls.
  await host.route("**/matchmake/create/**", (r) => r.continue({ postData: JSON.stringify({ ...r.request().postDataJSON(), road: "T295" }) }));
  await run(pages, "Chai Crew", (p) => p.goto(`${BASE}/game/play`));
  let first = await score(host);
  // Nobody touches anything, so some roads end without a point. Those cannot become a challenge.
  for (let i = 0; first === 0 && i < 5; i++) {
    await host.getByRole("button", { name: "Challenge another crew" }).click();
    host.expectErrors = true;
    await host.getByText("You need some points").waitFor();
    await each(pages, (p) => p.getByRole("button", { name: "Go again" }).click());
    await drive(pages);
    first = await score(host);
  }
  host.expectErrors = false;
  assert.ok(first > 0);
  assert.equal(new Set(await each(pages, score)).size, 1);
  await each(pages, (p) => inSight(p, "before sharing"));
  await pages[1].getByRole("button", { name: "Challenge another crew" }).click();
  await each(pages, (p) => p.getByRole("region", { name: "Your challenge" }).waitFor({ timeout: 10000 }));
  const link = `http://${(await host.getByRole("region", { name: "Your challenge" }).locator("p").first().textContent()).trim()}`;
  assert.match(link, /\/c\/[A-Za-z0-9_-]{22}$/);
  await host.waitForFunction(() => document.querySelector("section[aria-label='Your challenge'] img")?.naturalWidth === 1200, null, { timeout: 10000 });
  await host.waitForTimeout(700);
  await each(pages, (p) => inSight(p, "with the challenge panel"));
  await each(pages, (p, i) => shot(p, `result-first-${i}`));
  await host.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await host.getByRole("button", { name: "Copy link" }).click();
  await host.getByRole("button", { name: "Link copied" }).waitFor();
  assert.equal(await host.evaluate(() => navigator.clipboard.readText()), link);
  const [saved] = await Promise.all([host.waitForEvent("download"), host.getByRole("link", { name: "Save card" }).click()]);
  if (SHOTS) await saved.saveAs(`${SHOTS}/card.png`);
  say(`first crew scored ${first} and made a challenge`);

  // ---- Another crew opens the link ----
  const rivals = await each(VIEWS, person);
  const [rival] = rivals;
  const viaLink = async (p) => {
    await p.goto(link);
    await p.getByRole("heading", { name: "Can your crew beat Chai Crew?" }).waitFor();
    assert.ok((await p.locator("main").textContent()).includes(first.toLocaleString("en-IN")));
    await shot(p, "challenge-page", true);
    await p.getByRole("link", { name: "Beat this crew" }).click();
    await p.getByRole("heading", { name: "Beat Chai Crew" }).waitFor({ timeout: 40000 });
    await shot(p, "challenge-menu");
  };
  // At the same time a third crew takes the challenge on, but closes the game halfway.
  const walkers = await each(VIEWS, person);
  const walkedOut = run(walkers, "Early Leavers", (p) => p.goto(link).then(() => p.getByRole("link", { name: "Beat this crew" }).click()), null, true).then(() => each(walkers, (p) => p.context().close()));
  walkedOut.catch(() => {});
  await run(rivals, "Rival Riders", viaLink);
  // The same road with nobody touching anything is the same run, so this must be a tie.
  assert.equal(await score(rival), first);
  await each(rivals, (p) => p.locator("[data-outcome=tied]").waitFor({ timeout: 10000 }));
  await shot(rival, "result-tied");
  say("the same run again is a tie, and does not beat them");

  await each(rivals, (p) => p.getByRole("button", { name: "Go again" }).click());
  await rival.getByText(/^Beat Chai Crew/).waitFor();
  await shot(rivals[1], "challenge-lobby-phone");
  await drive(rivals, (p) => {
    setTimeout(() => void shot(p[0], "challenge-hud"), 5000);
    return tryHard(p);
  });
  const second = await score(rival);
  const wanted = second > first ? "won" : second < first ? "lost" : "tied";
  await each(rivals, (p) => p.locator(`[data-outcome=${wanted}]`).waitFor({ timeout: 10000 }));
  await shot(rival, `result-${wanted}`);
  await each(rivals, (p) => inSight(p, wanted));
  await shot(rivals[2], `result-${wanted}-phone`);
  say(`second try scored ${second}: ${wanted}`);
  await rival.getByRole("button", { name: "Challenge another crew" }).click();
  await rival.getByRole("region", { name: "Your challenge" }).waitFor({ timeout: 10000 });
  const back = `http://${(await rival.getByRole("region", { name: "Your challenge" }).locator("p").first().textContent()).trim()}`;
  assert.notEqual(back, link);
  await host.goto(link);
  await host.getByRole("heading", { name: "2 runs so far" }).waitFor();
  await host.goto(back);
  await host.getByRole("heading", { name: "Can your crew beat Rival Riders?" }).waitFor();
  say("the rivals sent a challenge back");

  await walkedOut;
  await host.waitForTimeout(3000);
  await host.goto(link);
  await host.getByRole("heading", { name: "2 runs so far" }).waitFor();
  say("a run the crew walked out of is not counted");
  return { link, host };
}

async function cheating() {
  const page = await person();
  page.expectErrors = true;
  await page.goto(`${BASE}/game`);
  const post = (path, body) => page.evaluate(async ([p, b]) => (await fetch(p, { method: "POST", body: JSON.stringify(b) })).status, [path, body]);
  assert.equal(await post("/game/api/internal/matches", { record: { result: { score: 999999 } }, attempt: null }), 401);
  assert.equal(await post("/game/api/internal/challenges", { matchId: randomUUID(), crewName: "Cheats" }), 401);
  assert.equal(await post("/game/api/internal/events", []), 401);
  assert.equal(await post("/game/api/events", { name: "challenge_completed", props: { challenge_id: "A".repeat(22), outcome: "won", score_delta: 9 } }), 400);
  assert.equal(await post("/game/api/events", { name: "landing_view", props: { nickname: "Asha" } }), 400);
  await page.goto(`${BASE}/game/play?challenge=${"A".repeat(22)}`);
  await page.getByRole("heading", { name: "No challenge here" }).waitFor();
  if (INTERNAL_SECRET) {
    const old = { matchId: randomUUID(), roomIdHash: "0123456789ab", rulesetVersion: "older-rules", mapId: "highway-fields", seed: "OLD001", startedAt: Date.now() - 60000, endedAt: Date.now(), crew: ROLES.map((role) => ({ role, autopilotTicks: 0 })), result: { score: 1234, durationMs: 60000, reason: "time_up", stability: 50, stats: { majorHits: 0, minorHits: 0 } } };
    assert.equal((await signed("/game/api/internal/matches", { record: old, attempt: null })).status, 200);
    const made = await (await signed("/game/api/internal/challenges", { matchId: old.matchId, crewName: "Old Timers" })).json();
    await page.goto(`${BASE}/game/play?challenge=${made.id}`);
    await page.getByText("The game has been updated since").waitFor();
    assert.equal(await page.getByRole("link", { name: "Beat this crew" }).count(), 0);
    if (DATABASE_URL) {
      const sql = postgres(DATABASE_URL, { max: 1, prepare: false });
      await sql`update challenges set ruleset_version = ${RULES}, created_at = now() - interval '9 days', expires_at = now() - interval '2 days' where id = ${made.id}`;
      await sql.end();
      await page.goto(`${BASE}/game/play?challenge=${made.id}`);
      await page.getByText("This challenge ended on").waitFor();
      assert.equal(await page.getByRole("link", { name: "Beat this crew" }).count(), 0);
      await shot(page, "challenge-expired", true);
      say("an expired challenge cannot be started");
    }
  }
  say("a browser cannot send a score, a win or a made-up event, and old rules are refused");
}

try {
  const parts = await Promise.allSettled([challengeLoop(), cheating()]);
  const failed = parts.filter((p) => p.status === "rejected").map((p) => p.reason.stack);
  if (failed.length) throw Object.assign(new Error("failed"), { stack: failed.join("\n") });
  const [{ link, host }] = parts.map((p) => p.value);
  if (DATABASE_URL) {
    const sql = postgres(DATABASE_URL, { max: 1, prepare: false });
    await sql`update challenges set status = 'cancelled' where id = ${link.split("/").at(-1)}`;
    await sql.end();
    host.expectErrors = true;
    await host.goto(link);
    await host.getByRole("heading", { name: "No challenge here" }).waitFor();
    say("a challenge the team has taken down is gone for everyone");
  }
} catch (error) {
  problems.push(error.stack);
  if (SHOTS) for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: `${SHOTS}/failed-${i}.png` }).catch(() => {});
}
await browser.close();
if (problems.length) {
  console.log("PROBLEMS\n" + [...new Set(problems)].join("\n"));
  process.exitCode = 1;
} else say("all checks passed");
