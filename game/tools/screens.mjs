/**
 * Visits every screen at laptop and phone sizes, takes a picture and measures what can be measured:
 * accessibility rules (axe-core), touch targets, text that is too small or cut off, and how much of the road the HUD covers.
 *
 * Start the game, then: SHOTS=folder node game/tools/screens.mjs. AXE is the path to axe.min.js, which is not part of the project.
 * ENGINE=webkit uses Safari's engine (`npx playwright install webkit` first).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const { BASE_URL: BASE = "http://localhost:3000", SHOTS = "test-results/screens", AXE, ENGINE } = process.env;
await mkdir(SHOTS, { recursive: true });
const axe = AXE ? await readFile(AXE, "utf8") : null;
const SIZES = { laptop: [1440, 900], phone: [390, 844], small: [360, 640], wide: [844, 390], tiny: [667, 375], tablet: [1024, 768] };
const ROLES = ["Driver", "Navigator", "Jelly Master", "Chaos Manager"];
const browser = ENGINE === "webkit" ? await webkit.launch() : await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const report = [];
const each = (list, run) => Promise.all(list.map(run));

async function person(size) {
  const [width, height] = SIZES[size];
  const touch = size !== "laptop";
  const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, bypassCSP: true });
  await context.addInitScript(() => localStorage.setItem("auto-chaos:settings", JSON.stringify({ quality: "low", muted: true })));
  return context.newPage();
}

async function look(page, state, size = null) {
  if (size) {
    const [width, height] = SIZES[size];
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(350);
  }
  const { width, height } = page.viewportSize();
  const name = `${state}-${width}x${height}`;
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const found = await page.evaluate(() => {
    const W = innerWidth, H = innerHeight;
    const visible = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.opacity !== "0" && !el.closest("[inert]") && !el.closest(".sr-only"); };
    const label = (el) => (el.getAttribute("aria-label") || el.textContent || el.name || el.tagName).trim().slice(0, 30);
    const small = [], below = [], tiny = [], cut = [];
    for (const el of document.querySelectorAll("button, a[href], input, select, textarea, summary")) {
      if (!visible(el)) continue;
      const box = (el.closest("label") ?? el).getBoundingClientRect();
      const inText = el.tagName === "A" && getComputedStyle(el).display === "inline";
      if (!inText && (box.width < 43.5 || box.height < 43.5)) small.push(`${label(el)} ${Math.round(box.width)}x${Math.round(box.height)}`);
      if (el.matches(".btn-main") && box.bottom > H + 1) below.push(`${label(el)} by ${Math.round(box.bottom - H)} px`);
    }
    for (const el of document.querySelectorAll("body *")) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !visible(el)) continue;
      const s = getComputedStyle(el);
      if (parseFloat(s.fontSize) < 13) tiny.push(`${label(el)} ${s.fontSize}`);
      if (s.overflow !== "visible" && el.scrollWidth > el.clientWidth + 1) cut.push(label(el));
    }
    const board = document.querySelector("[role=dialog], section.board");
    const main = [...(board?.querySelectorAll(".btn-main") ?? [])].filter(visible)[0];
    if (board && main && main.getBoundingClientRect().bottom > board.getBoundingClientRect().bottom + 1) below.push(`${label(main)} (inside the scrolling board)`);
    for (const el of document.querySelectorAll(".board")) if (visible(el) && el.scrollWidth > el.clientWidth + 1) cut.unshift(`BOARD wider than its frame by ${el.scrollWidth - el.clientWidth} px`);
    const alert = document.querySelector("[role=alert]");
    if (alert && visible(alert) && board && alert.getBoundingClientRect().bottom > board.getBoundingClientRect().bottom + 1) below.push("the error message");
    return { small, below, tiny: [...new Set(tiny)], cut: [...new Set(cut)], sideways: document.documentElement.scrollWidth > W + 1 };
  });
  if (axe) {
    await page.evaluate(axe);
    found.axe = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.length}x ${v.nodes[0].target.join(" ").slice(0, 90)} ${v.nodes[0].any[0]?.message?.slice(0, 130) ?? ""}`));
  }
  report.push({ name, ...found });
}

/** Share of the middle of the road (the centre 40 % by 70 %) under the HUD, and of the whole screen. */
const cover = (page) => page.evaluate(() => {
  let middle = 0, all = 0, m = 0, n = 0;
  for (let y = 0.02; y < 1; y += 0.03) for (let x = 0.02; x < 1; x += 0.03) {
    const hit = document.elementsFromPoint(x * innerWidth, y * innerHeight).find((e) => e.tagName !== "CANVAS" && (getComputedStyle(e).backgroundColor !== "rgba(0, 0, 0, 0)"));
    const covered = Boolean(hit) && hit !== document.body && hit !== document.documentElement && !hit.querySelector("canvas");
    n++; all += covered;
    if (x > 0.3 && x < 0.7 && y > 0.3) { m++; middle += covered; }
  }
  return { middle: Math.round((100 * middle) / m), all: Math.round((100 * all) / n) };
});

async function pages() {
  const jobs = [["website", "/"], ["landing", "/game"], ["explore", "/game/explore"], ["privacy", "/game/privacy"], ["no-challenge", `/game/c/${"A".repeat(22)}`], ["not-found", "/nowhere"]];
  await each(["laptop", "phone", "small"], async (size) => {
    const page = await person(size);
    for (const [state, path] of jobs) { await page.goto(BASE + path); await page.waitForTimeout(250); await look(page, state); }
    await page.context().close();
  });
}

async function menus() {
  await each(["laptop", "phone", "wide"], async (size) => {
    const page = await person(size);
    await page.goto(`${BASE}/game/play`);
    await page.getByRole("button", { name: "Make a room" }).waitFor({ timeout: 40000 });
    await page.waitForTimeout(500);
    await look(page, "menu");
    if (size !== "laptop") await look(page, "menu", size === "phone" ? "small" : "tiny");
    await page.getByRole("button", { name: "How to play" }).click();
    await page.getByRole("dialog").waitFor();
    await page.waitForTimeout(400);
    await look(page, "lesson");
    await page.goto(`${BASE}/game/play?room=ZZZZZZ`);
    await page.getByLabel("Your name").fill("Asha");
    await page.getByRole("button", { name: "Join", exact: true }).click();
    await page.getByRole("alert").first().waitFor();
    await page.waitForTimeout(400);
    await look(page, "wrong-code");
    await page.context().close();
  });
}

async function practice() {
  await each(["laptop", "wide", "phone"], async (size) => {
    const page = await person(size);
    await page.goto(`${BASE}/game/play?road=CHAOS`);
    await page.getByRole("button", { name: /^(Drive|Go|Start)/ }).first().waitFor({ timeout: 40000 });
    await page.waitForTimeout(700);
    await look(page, "practice-seats");
    await page.context().close();
  });
}

async function crew() {
  const who = await each(["wide", "wide", "wide", "wide"], person);
  const [host, ...friends] = who;
  await host.goto(`${BASE}/game/play`);
  await host.getByLabel("Your name").fill("Asha");
  await host.getByRole("button", { name: "Make a room" }).click();
  await host.getByRole("region", { name: "Crew room" }).waitFor({ timeout: 40000 });
  for (const s of ["tiny", "phone", "laptop", "wide"]) await look(host, "lobby-alone", s);
  const code = /room=([A-Z0-9]{6})/.exec(host.url())[1];
  await each(friends, async (p, i) => {
    await p.goto(`${BASE}/game/play?room=${code}`);
    await p.getByLabel("Your name").fill(["Balasubramaniam", "Zo", "Meher"][i]);
    await p.getByRole("button", { name: "Join", exact: true }).click();
    await p.getByRole("region", { name: "Crew room" }).waitFor({ timeout: 40000 });
  });
  for (const [i, p] of who.entries()) await p.getByRole("button", { name: new RegExp(`^${ROLES[i]}`) }).click();
  await each(who, (p) => p.getByRole("button", { name: "I am ready" }).click());
  await host.getByText("All set. Start when you like.").waitFor();
  for (const s of ["tiny", "laptop", "wide"]) await look(host, "lobby-ready", s);
  await host.getByRole("button", { name: "Start the auto" }).click();
  await each(who, (p) => p.getByRole("group", { name: /controls/ }).first().waitFor({ timeout: 15000 }));
  await host.waitForTimeout(3500);
  // Keep the jelly on for long enough to photograph everything.
  let on = true;
  void (async () => { while (on) { await who[3].keyboard.press("Digit3").catch(() => {}); await host.waitForTimeout(1500); } })();
  void (async () => { while (on) { await host.keyboard.press("ArrowDown", { delay: 900 }).catch(() => {}); await host.waitForTimeout(150); } })();
  await each(who, async (p, i) => {
    const role = ROLES[i].toLowerCase().replace(" ", "-");
    for (const s of ["tiny", "phone", "laptop", "wide"]) {
      await look(p, `hud-${role}`, s);
      report.at(-1).cover = await cover(p);
    }
  });
  await who[1].getByRole("button", { name: "Menu" }).click();
  await who[1].getByRole("dialog").waitFor();
  await look(who[1], "game-menu", "tiny");
  await who[1].keyboard.press("Escape");
  await each(who, (p) => p.getByRole("dialog", { name: "Results" }).waitFor({ timeout: 110000 }));
  on = false;
  await host.waitForTimeout(600);
  for (const s of ["tiny", "phone", "laptop", "wide"]) await look(host, "results", s);
}

const done = await Promise.allSettled([pages(), menus(), practice(), crew()]);
for (const d of done) if (d.status === "rejected") { console.log("FAILED", d.reason.stack.slice(0, 500)); process.exitCode = 1; }
await browser.close();
report.sort((a, b) => a.name.localeCompare(b.name));
await writeFile(`${SHOTS}/report.json`, JSON.stringify(report, null, 1));
for (const r of report) {
  const notes = [r.sideways && "scrolls sideways", r.cover && `HUD covers ${r.cover.middle}% of the middle, ${r.cover.all}% of the screen`, ...["small", "below", "tiny", "cut", "axe"].map((k) => r[k]?.length && `${k}: ${r[k].slice(0, 5).join(" | ")}`)].filter(Boolean);
  if (notes.length) console.log(`${r.name}\n   ${notes.join("\n   ")}`);
}
console.log(`${report.length} pictures`);
