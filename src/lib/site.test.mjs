// node --test src/lib/site.test.mjs
// Search engines may only ever see the real site with real content.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const src = new URL("../", import.meta.url).href;
let run = 0;
// Next resolves "@/" and missing extensions itself. Every run gets fresh modules, because they read the environment once.
registerHooks({
  resolve(name, context, next) {
    const path = name.startsWith("@/") ? src + name.slice(2) : name;
    return /^(\.|file:.*\/src\/)/.test(path) ? next(`${path.replace(/\.ts$/, "")}.ts?run=${run}`, context) : next(name, context);
  },
});

async function files(env) {
  run++;
  for (const name of ["SITE_URL", "SITE_PREVIEW", "NODE_ENV"]) delete process.env[name];
  Object.assign(process.env, env);
  const [robots, sitemap] = await Promise.all([import("@/app/robots.ts"), import("@/app/sitemap.ts")]);
  return { robots: robots.default(), sitemap: sitemap.default() };
}

test("everything is closed unless the address is set and samples are off", async () => {
  for (const env of [
    { NODE_ENV: "production" },
    { NODE_ENV: "production", SITE_URL: "https://noklu.test", SITE_PREVIEW: "1" },
    { NODE_ENV: "development", SITE_URL: "https://noklu.test" },
  ]) {
    const { robots, sitemap } = await files(env);
    assert.deepEqual(robots, { rules: { userAgent: "*", disallow: "/" } });
    assert.deepEqual(sitemap, []);
  }
});

test("the live site opens the home page and keeps the workshop pages out", async () => {
  const { robots, sitemap } = await files({ NODE_ENV: "production", SITE_URL: "https://noklu.test/" });
  assert.equal(robots.rules.allow, "/");
  assert.deepEqual(robots.rules.disallow, ["/states", "/design-system"]);
  assert.equal(robots.sitemap, "https://noklu.test/sitemap.xml");
  assert.deepEqual(sitemap, ["/", "/game", "/game/explore"].map((path) => ({ url: `https://noklu.test${path}` })));
});

test("an address without https:// stops the build", async () => {
  await assert.rejects(files({ NODE_ENV: "production", SITE_URL: "noklu.test" }));
});
