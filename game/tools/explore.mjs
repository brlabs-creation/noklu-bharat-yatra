/** Explore India in real browsers: pick a place by touch, by keyboard and by search, drive there, and let a crew vote. BASE_URL=… SHOTS=folder node game/tools/explore.mjs */
import assert from "node:assert/strict";
import { chromium } from "playwright";

const site = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const LAPTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const UPRIGHT = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const problems = [];
const open = async (path, options) => {
  const page = await (await browser.newContext(options)).newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  await page.goto(site + path);
  return page;
};
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
/** Reads where a drawn state really is, so the test touches the outline and not a box. */
const inside = async (page, name) => {
  // The map may still be on its way in, so ask until it listens and the outline is under the point.
  const found = await page.waitForFunction((label) => {
    const path = [...document.querySelectorAll("path[role=button]")].find((p) => p.getAttribute("aria-label").startsWith(label));
    // Drawn by the server, but not listening yet.
    if (!path || !Object.keys(path).some((k) => k.startsWith("__reactProps"))) return null;
    const box = path.getBoundingClientRect();
    for (let i = 0; i < 400; i++) {
      const [x, y] = [box.x + box.width * ((i * 0.618) % 1), box.y + box.height * ((i * 0.383) % 1)];
      if (document.elementFromPoint(x, y) === path) return [x, y];
    }
    return null;
  }, name, { timeout: 10000 });
  return found.jsonValue();
};

const tests = {
  async "a laptop: hover shows the name, a click opens the state, a city starts its own road"() {
    const page = await open("/game", LAPTOP);
    await page.getByRole("link", { name: "Explore India" }).click();
    await page.getByRole("heading", { name: "Every state has its own chaos" }).waitFor();
    await shot(page, "explore-laptop");
    const [x, y] = await inside(page, "Rajasthan");
    await page.mouse.move(x, y);
    await page.locator(".chip", { hasText: "Rajasthan" }).waitFor();
    await page.mouse.click(x, y);
    await page.getByRole("heading", { name: "Jaipur" }).waitFor();
    await page.waitForTimeout(600);
    await page.locator("g[role=button][aria-label=Jaisalmer]").click();
    await page.getByRole("heading", { name: "Jaisalmer" }).waitFor();
    assert.ok(await page.getByRole("img", { name: /Jaisalmer/ }).evaluate((i) => i.decode().then(() => i.naturalWidth > 0)));
    await shot(page, "explore-laptop-city");
    await page.getByRole("link", { name: "Play here" }).click();
    await page.getByRole("button", { name: "Practise alone" }).click();
    await page.getByRole("heading", { name: "Jaisalmer" }).waitFor();
    await page.getByRole("button", { name: "Start the auto" }).click();
    await page.getByText("Coming up").or(page.getByRole("progressbar")).first().waitFor({ state: "attached", timeout: 30000 });
    await page.waitForTimeout(6000);
    await shot(page, "explore-laptop-drive");
  },
  async "touch, both ways up: tap a state, drag without choosing, zoom out, search"() {
    for (const [name, options] of [["phone", PHONE], ["upright", UPRIGHT]]) {
      const page = await open("/game/explore", options);
      await page.getByRole("heading", { name: "Every state has its own chaos" }).waitFor();
      await shot(page, `explore-${name}`);
      await page.touchscreen.tap(...(await inside(page, "Karnataka")));
      await page.getByRole("heading", { name: "Bengaluru" }).waitFor();
      await page.getByRole("button", { name: "All of India" }).click();
      await page.getByRole("combobox").fill("kohi");
      await page.getByRole("option", { name: /Kohima/ }).tap();
      await page.getByRole("heading", { name: "Kohima" }).waitFor();
      await page.waitForTimeout(700);
      await shot(page, `explore-${name}-city`);
      assert.ok(await page.getByRole("link", { name: "Play here" }).evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight), "Play here is in sight");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scrolling");
      await page.getByRole("button", { name: "Random" }).tap();
      await page.context().close();
    }
  },
  async "the keyboard alone, and the yatra as the website plans it"() {
    const page = await open("/game/explore?place=leh", LAPTOP);
    await page.getByRole("heading", { name: "Leh" }).waitFor();
    await page.getByRole("combobox").fill("goa");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "Margao" }).waitFor();
    await page.getByRole("button", { name: "Kerala" }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "Kochi" }).waitFor();
    await page.getByRole("radio", { name: "The yatra" }).check({ force: true });
    await page.getByRole("heading", { name: "Jammu to Kanyakumari" }).waitFor();
    await page.getByText("Cities and dates can still change").waitFor();
    assert.equal(await page.locator("g[role=button][aria-label*=stop]").count(), 16);
    await page.getByRole("button", { name: "Drive the yatra" }).click();
    await page.locator("g[aria-pressed=true][aria-label^=Amritsar]").waitFor();
    await page.getByRole("button", { name: "Stop here" }).click();
    await page.getByRole("button", { name: /^Goa/ }).last().click();
    await page.getByRole("link", { name: "Play here" }).waitFor();
    await page.waitForTimeout(2800);
    await shot(page, "explore-journey");
  },
  async "a crew votes, sees one place, and drives there together"() {
    const host = await open("/game/play?place=amritsar", LAPTOP);
    await host.getByRole("textbox", { name: /name/i }).first().fill("Asha");
    await host.getByRole("button", { name: "Make a room" }).click();
    const code = (await host.locator("p.select-text").first().textContent()).trim();
    await host.getByRole("heading", { name: "Amritsar" }).waitFor();
    const friend = await open(`/game/play?room=${code}`, PHONE);
    await friend.getByRole("textbox", { name: /name/i }).first().fill("Kabir");
    await friend.getByRole("button", { name: /Join|Hop in|Get in/ }).first().click();
    await friend.getByRole("heading", { name: "Amritsar" }).waitFor();
    await friend.getByRole("button", { name: "Suggest" }).click();
    await friend.getByRole("combobox").fill("munnar");
    await friend.getByRole("option", { name: /Munnar/ }).click();
    await friend.waitForTimeout(900);
    await shot(friend, "explore-vote-phone");
    await friend.getByRole("button", { name: "Vote for this place" }).click();
    // One vote each: the host decides, so nothing changes yet.
    await host.getByRole("list", { name: "Votes" }).waitFor();
    await host.getByRole("heading", { name: "Amritsar" }).waitFor();
    await shot(host, "explore-votes");
    await host.getByRole("button", { name: /^Munnar/ }).click();
    for (const page of [host, friend]) await page.getByRole("heading", { name: "Munnar" }).waitFor();
    await host.getByRole("checkbox", { name: /Fill empty seats/ }).click();
    await host.getByRole("button", { name: /^Driver/ }).click();
    await friend.getByRole("button", { name: /^Jelly Master/ }).click();
    for (const page of [host, friend]) await page.getByRole("button", { name: "I am ready" }).click({ timeout: 45000 });
    await host.getByRole("button", { name: "Start the auto" }).click();
    await friend.waitForTimeout(12000);
    for (const [page, name] of [[host, "laptop"], [friend, "phone"]]) await shot(page, `explore-munnar-${name}`);
    assert.equal(await friend.getByText("reconnect", { exact: false }).count(), 0);
  },
};

const only = process.argv[2];
await Promise.all(
  Object.entries(tests).filter(([name]) => !only || name.includes(only)).map(async ([name, run]) => {
    const began = Date.now();
    try {
      await run();
      console.log(`ok    ${name} (${Math.round((Date.now() - began) / 1000)} s)`);
    } catch (error) {
      process.exitCode = 1;
      console.log(`FAIL  ${name}\n      ${String(error.stack).split("\n").slice(0, 8).join("\n      ")}`);
    }
  }),
);
await browser.close();
const real = problems.filter((p) => !/favicon/.test(p));
if (real.length) {
  process.exitCode = 1;
  console.log(`FAIL  errors in the browser:\n      ${[...new Set(real)].slice(0, 10).join("\n      ")}`);
}
