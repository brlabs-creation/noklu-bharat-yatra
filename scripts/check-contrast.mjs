// Fails when a text/background pair used in the design system drops below WCAG AA.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
const colour = Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [text, background, minimum]. 3 is the AA floor for large type only.
const pairs = [
  ["ink", "mint", 4.5], ["ink", "sky", 4.5], ["ink", "white", 4.5], ["ink", "pulp", 4.5], ["ink", "mint-shade", 4.5],
  ["white", "cobalt", 4.5], ["white", "ink", 4.5], ["white", "rani", 4.5], ["white", "rani-deep", 4.5],
  ["cobalt-deep", "mint", 4.5], ["cobalt-deep", "sky", 4.5], ["rani-deep", "mint", 4.5], ["rani-deep", "sky", 3], ["rani-deep", "white", 4.5],
  ["cobalt", "mint", 3], ["cobalt", "sky", 3], ["mint", "cobalt", 3],
  ["pulp-deep", "pulp", 4.5], ["currant-deep", "currant", 4.5], ["lychee", "lychee-soft", 4.5],
];

const failures = pairs.filter(([text, ground, min]) => {
  if (!colour[text] || !colour[ground]) throw new Error(`Unknown token in pair: ${text} on ${ground}`);
  const value = ratio(colour[text], colour[ground]);
  console.log(`${value >= min ? "ok  " : "FAIL"} ${value.toFixed(2)} (needs ${min})  ${text} on ${ground}`);
  return value < min;
});
process.exit(failures.length ? 1 : 0);
