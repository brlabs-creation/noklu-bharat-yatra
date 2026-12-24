/**
 * Plays the built game in a real browser and checks controls, layout and failure screens.
 * Start the game first (`npm run build && npm run build:game-server && npm run start:all`), then run `npm run game:e2e`.
 * Set BASE_URL to test another address. Uses the installed Chrome. Four checks run side by side.
 */
import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const LANDSCAPE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const problems = [];
/** The browser windows of the check that is running. They close with it, so finished games do not slow down the next ones. */
const windows = new AsyncLocalStorage();

async function open(options = {}, { path = "/game/play?road=CHAOS&dev=1", init, ready = "Pick your seat" } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
  windows.getStore().push(context);
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  if (init) await page.addInitScript(init);
  await page.goto(BASE + path);
  await page.getByText(ready).waitFor({ timeout: 40000 });
  return page;
}
async function start(page, seat) {
  await page.getByText(seat, { exact: true }).click();
  await page.getByRole("button", { name: "Start the auto" }).click();
  await page.locator("summary").click();
  await page.waitForFunction(() => /playing/.test(document.querySelector("details")?.textContent ?? ""), null, { timeout: 15000 });
}
/** Reads the developer panel, which refreshes twice a second. */
async function telemetry(page) {
  await page.waitForTimeout(550);
  const text = await page.locator("details").textContent();
  const [, s, x, lean] = /s (-?\d+) · x (-?[\d.]+) · lean (-?[\d.]+)/.exec(text);
  return { s: +s, x: +x, lean: +lean };
}

/** Waits for the auto to get somewhere, however slow the test machine is. */
async function until(page, condition, tries = 12) {
  for (let i = 0; i < tries; i++) {
    const now = await telemetry(page);
    if (condition(now)) return now;
  }
  assert.fail(`never happened: ${condition}`);
}

const checks = {
  async "shared links have a preview, and an invite gives nothing away"() {
    for (const [path, title] of [["/game", "The Great Indian Auto Chaos"], ["/game/play?room=QWERTY", "Your crew is waiting"]]) {
      const head = (await (await fetch(BASE + path, { headers: { "user-agent": "WhatsApp/2.23.20.0 A" } })).text()).split("</head>")[0];
      const tag = (name) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(head)?.[1];
      for (const kind of ["og", "twitter"]) {
        assert.equal(tag(`${kind}:title`), title);
        assert.ok(tag(`${kind}:description`));
        assert.match(tag(`${kind}:image`), /^https?:\/\//);
      }
      assert.equal(tag("twitter:card"), "summary_large_image");
      const previews = [...head.matchAll(/<meta (?:property|name)="(?:og|twitter):[^>]*>/g)].join("");
      assert.ok(!/QWERTY|seat/i.test(previews), previews);
      const picture = await fetch(new URL(new URL(tag("og:image")).pathname, BASE));
      assert.equal(picture.headers.get("content-type"), "image/jpeg");
      const bytes = new Uint8Array(await picture.arrayBuffer());
      assert.ok(bytes.length < 300_000, `${bytes.length} bytes`);
    }
  },

  async "keyboard steers, pause freezes the run"() {
    const page = await open();
    await start(page, "Driver");
    await page.keyboard.down("ArrowRight");
    await until(page, (t) => t.x > 1);
    await page.keyboard.up("ArrowRight");
    await page.keyboard.down("KeyA");
    await until(page, (t) => t.x < -1);
    await page.keyboard.up("KeyA");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog", { name: "Paused" }).waitFor();
    const before = await telemetry(page);
    const after = await telemetry(page);
    assert.equal(after.s, before.s);
    await page.getByRole("button", { name: "Keep going" }).click();
    await until(page, (t) => t.s > after.s);
  },

  async "starting before the 3D scene is ready shows real progress, then plays"() {
    const page = await open({}, {
      init: () => {
        // Shaders stay "not ready" for a while, so the start always comes too early.
        const real = WebGL2RenderingContext.prototype.getProgramParameter;
        const from = performance.now();
        WebGL2RenderingContext.prototype.getProgramParameter = function (program, name) {
          return name === 0x91b1 && performance.now() - from < 5000 ? false : real.call(this, program, name);
        };
      },
    });
    await page.getByText("Driver", { exact: true }).click();
    await page.getByRole("button", { name: "Start the auto" }).click();
    const bar = page.getByRole("progressbar", { name: "Loading" });
    await bar.waitFor();
    assert.ok(+(await bar.getAttribute("aria-valuenow")) < 100);
    await page.locator("summary").click();
    await until(page, (t) => t.s > 0, 30);
  },

  async "a seat rejects inputs that belong to other roles"() {
    const page = await open();
    await start(page, "Driver");
    await page.getByRole("button", { name: "Test seat ownership" }).click();
    const reply = await page.locator("details pre").textContent();
    assert.match(reply, /driver: accepted/);
    assert.equal(reply.match(/not_role_owner/g)?.length, 3);
  },

  async "two fingers hold two touch controls at once"() {
    const page = await open(LANDSCAPE);
    await start(page, "Driver");
    const middle = async (name) => {
      const b = await page.getByRole("button", { name, exact: true }).boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    // Laptops start with buttons and phones with the slide pad. The menu changes it for both.
    await page.getByRole("button", { name: "Pause" }).click();
    assert.equal(await page.getByLabel("Steering").inputValue(), "slide");
    await page.getByLabel("Steering").selectOption("buttons");
    await page.getByRole("button", { name: "Keep going" }).click();
    await page.waitForFunction(() => /playing/.test(document.querySelector("details")?.textContent ?? ""), null, { timeout: 15000 });
    const touch = await page.context().newCDPSession(page);
    const points = [{ ...(await middle("Right")), id: 1 }, { ...(await middle("Brake")), id: 2 }];
    const from = await telemetry(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points });
    assert.equal(await page.locator(".pad[data-pressed]").count(), 2);
    await until(page, (t) => t.x > from.x + 0.5);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    assert.equal(await page.locator(".pad[data-pressed]").count(), 0);
  },

  async "the slide pad steers by degrees together with the brake, and lets go cleanly"() {
    const page = await open(LANDSCAPE);
    await start(page, "Driver");
    const pad = await page.getByRole("slider", { name: "Steer" }).boundingBox();
    const brake = await page.getByRole("button", { name: "Brake" }).boundingBox();
    const y = pad.y + pad.height / 2;
    const at = (x) => [{ x, y, id: 1 }, { x: brake.x + 40, y: brake.y + 40, id: 2 }];
    const touch = await page.context().newCDPSession(page);
    // The browser hands out finger moves once a frame.
    const wheel = (from, to) => page.waitForFunction(([a, b]) => { const v = +document.querySelector(".slide").getAttribute("aria-valuenow"); return v >= a && v <= b; }, [from, to], { timeout: 4000 });
    const from = await telemetry(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(pad.x + pad.width / 2) });
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(pad.x + pad.width * 0.65) });
    await wheel(20, 80);
    assert.equal(await page.locator(".pad[data-pressed]").count(), 1);
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(pad.x + pad.width + 60) });
    await wheel(100, 100);
    await until(page, (t) => t.x > from.x + 0.5);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await wheel(0, 0);
  },

  async "the Navigator chooses a road at the split"() {
    const page = await open();
    await start(page, "Navigator");
    await page.getByText(/Choose a road/).waitFor({ timeout: 40000 });
    await page.keyboard.press("ArrowLeft");
    await page.getByText("Going left").waitFor({ timeout: 2000 });
  },

  async "controls never overlap and the road stays visible"() {
    // One page is resized through every size, so the checks fit into a single run.
    const page = await open(LANDSCAPE, { path: "/game/play?road=CHAOS" });
    await page.getByText("All four seats").click();
    await page.getByRole("button", { name: "Start the auto" }).click();
    for (const [width, height] of [[844, 390], [667, 375], [1440, 810], [1024, 768], [390, 844], [360, 640]]) {
      await page.setViewportSize({ width, height });
      // The first upright size must ask the player to turn the phone, and hides the controls until answered.
      if (width === 390) await page.getByText("Play upright anyway").click();
      await page.locator(".pad").first().waitFor();
      await page.waitForTimeout(400);
      const report = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll(".pad, .slide, .btn:not(.pad), .board")].map((el) => ({ name: el.textContent.slice(0, 14), r: el.getBoundingClientRect() }));
        const bad = [];
        boxes.forEach(({ name, r }, i) => {
          if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(`${name} is off screen`);
          if (r.width < 44 || r.height < 44) bad.push(`${name} is too small to touch`);
          for (const o of boxes.slice(i + 1)) if (r.left < o.r.right && o.r.left < r.right && r.top < o.r.bottom && o.r.top < r.bottom) bad.push(`${name} overlaps ${o.name}`);
        });
        for (const label of document.querySelectorAll(".pad > span:not([aria-hidden])")) if (parseFloat(getComputedStyle(label).fontSize) < 14) bad.push(`${label.textContent} is smaller than 14 px`);
        for (const fx of [0.42, 0.5, 0.58]) for (const fy of [0.3, 0.45, 0.6]) if (document.elementFromPoint(innerWidth * fx, innerHeight * fy)?.tagName !== "CANVAS") bad.push(`view is covered at ${fx}, ${fy}`);
        return bad;
      });
      assert.deepEqual(report, [], `${width}x${height}`);
    }
  },

  async "lost graphics show a message and recover"() {
    const page = await open();
    await start(page, "Driver");
    await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      const lose = canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
      // Browsers ignore a restore that comes before the loss was announced.
      canvas.addEventListener("webglcontextlost", () => setTimeout(() => lose.restoreContext(), 1200), { once: true });
      lose.loseContext();
    });
    await page.getByText("The graphics stopped").waitFor();
    await page.getByText("The graphics stopped").waitFor({ state: "detached", timeout: 20000 });
    await page.getByRole("button", { name: "Keep going" }).click();
    await until(page, (t) => t.s > 0);
  },

  async "a browser without WebGL 2 gets an explanation"() {
    const page = await open({}, {
      ready: "This browser cannot show 3D",
      init: () => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          return type === "webgl2" ? null : real.call(this, type, ...rest);
        };
      },
    });
    await page.getByRole("link", { name: "Back to the start" }).click();
    await page.getByRole("heading", { name: "The Great Indian Auto Chaos" }).waitFor();
  },

  async "a full run reaches the results and can start again"() {
    const page = await open();
    await start(page, "Watch");
    const results = page.getByRole("dialog", { name: "Results" });
    await results.waitFor({ timeout: 110000 });
    assert.match(await results.textContent(), /Pahunch gaye/);
    assert.equal(await results.locator("li").count(), 4);
    await page.getByRole("button", { name: "New road" }).click();
    await results.waitFor({ state: "detached" });
    await until(page, (t) => t.s > 0);
  },
};

let failed = 0;
const only = process.argv[2];
// The long full run goes first. Four games at a time is what a laptop can draw without stalling.
const queue = Object.entries(checks).filter(([name]) => !only || name.includes(only)).reverse();
async function worker() {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, run] = next;
    const at = Date.now();
    const mine = [];
    try {
      await windows.run(mine, run);
      console.log(`ok    ${name} (${((Date.now() - at) / 1000).toFixed(0)} s)`);
    } catch (error) {
      failed++;
      console.log(`FAIL  ${name}\n      ${error.message.split("\n").slice(0, 12).join("\n      ")}`);
    } finally {
      await Promise.all(mine.map((context) => context.close()));
    }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
await browser.close();
if (problems.length) console.log("Browser errors:\n" + [...new Set(problems)].join("\n"));
process.exitCode = failed || problems.length ? 1 : 0;
