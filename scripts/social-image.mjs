// Draws the picture people see when the link is shared. Run it only when the headline or the art changes:
//   node scripts/social-image.mjs
// It needs Google Chrome (or CHROME=/path/to/it) and a connection, for the headline font.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const chrome = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const asset = (file) => pathToFileURL(path.join(root, "public", "assets", file)).href;
const work = mkdtempSync(path.join(tmpdir(), "noklu-social-"));

// Same words as campaign.headline, same colours as tokens.css.
writeFileSync(path.join(work, "card.html"), `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Modak&display=block">
<style>
  * { margin: 0; box-sizing: border-box }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #7bea9d url("${asset("backgrounds/noklu-checker.svg")}") 50% 40% / 1500px }
  .road { position: absolute; inset: auto 0 0; height: 300px; background: #2652ef; clip-path: polygon(0 62%, 74% 0, 100% 30%, 100% 100%, 0 100%) }
  h1 { position: absolute; left: 52px; top: 40px; font: 400 114px/0.96 Modak; color: #2652ef; white-space: nowrap }
  h1 span { display: block }
  .logo { position: absolute; left: 56px; bottom: 44px; width: 250px }
  /* Tyres and shadow as in src/components/auto/auto.tsx: the photo stops at the bumper. */
  .auto { position: absolute; left: 722px; top: 44px; width: 440px }
  .auto img { display: block; position: relative; width: 100% }
  .auto::before { content: ""; position: absolute; inset: auto 1% -7%; height: 9%; border-radius: 50%; background: #173bb8 }
  .auto i { position: absolute; bottom: -4.5%; width: 15%; height: 12%; background: #0c1645; border-radius: 0 0 28% 28% }
</style>
<div class="road"></div>
<div class="auto"><i style="left: 9%"></i><i style="right: 9%"></i><img src="${asset("auto/real-auto-rear.webp")}"></div>
<h1><span>Ek auto.</span><span>Poora India.</span><span>Full masti.</span></h1>
<img class="logo" src="${asset("brand/noklu-logo-cream.svg")}">`);

const shot = path.join(work, "card.png");
execFileSync(chrome, [
  "--headless=new", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=2", "--window-size=1200,630",
  "--virtual-time-budget=8000", `--user-data-dir=${path.join(work, "profile")}`, `--screenshot=${shot}`, pathToFileURL(path.join(work, "card.html")).href,
], { stdio: "ignore" });

const { size, width, height } = await sharp(shot).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: "4:4:4" })
  .toFile(path.join(root, "src", "app", "opengraph-image.jpg"));
rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
console.log(`opengraph-image.jpg, ${width} by ${height}, ${Math.round(size / 1024)} KB`);
