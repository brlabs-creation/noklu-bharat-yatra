# Brand assets: NoKlu

All settings are in `game/web/brand/brand.ts`. Show the mark with `<BrandMark place="…" />`.

## What we have

| File | What it is |
| --- | --- |
| `public/game/brand/noklu-logo.webp`, `.png` | The round logo, 480 × 480, transparent outside the circle |

**Source:** `assets-source/noklu-logo-artwork.jpg`, the artwork the website's logo was traced from, cropped to a circle. Nothing was redrawn, recoloured or stretched.

**Status: pending.** We have no written approval from NoKlu. Until `approval.logo` is `"approved"`, every page says "Not an official product of any brand."

Colours measured on the picture: blue `#1058f8`, sky `#78d0f8`, green `#44f098`. They are close readings, not official values.

## Rules in the code

- Never recolour, redraw, stretch, crop or animate the mark. It is at least 36 px high and keeps an eighth of its size free on every side.
- If a white or dark version is asked for and missing, the full-colour mark is shown on a plain white plate.
- It appears only where a switch in `places` is on: landing, map, challenge, share card, results, the auto and pit stops. Not on the HUD, pause menu, lobby or loading screen.
- The product card shows only a real, approved product. While developing it shows an empty frame that says "Product photo goes here". Buttons stay hidden without an address.
- For layout tests, `NEXT_PUBLIC_BRAND_TEST_BLOCK=1` shows a grey "LOGO" block. A production build refuses to start with it, and also refuses products without approval.

## What NoKlu needs to send

| Needed | Format |
| --- | --- |
| Full-colour logo | SVG, or PNG at least 2048 × 2048 with transparency → `logos.full` |
| White, dark and one-line versions, if they exist | SVG → `logos.white`, `logos.dark`, `logos.compact` |
| Small icon | SVG and PNG 512 × 512 → `logos.favicon` |
| Logo rules | Clear space, smallest size, allowed backgrounds, whether it may be on a 3D sign |
| Official colour values | HEX |
| Product photos | PNG or WebP, at least 1200 × 1200, transparent, one for each product |
| Product facts | Exact name and one approved sentence for each. No health or nutrition claim without its written proof |

Written approvals needed, by name, date and e-mail:

1. Use of the logo in this game, on its website and on share pictures.
2. The line "A NoKlu experience" and the name "NoKlu Auto Chaos".
3. Each product photo and sentence. Write the approver into `approvedBy`.
4. The country or countries, and how long the approval lasts.

After that, set `approval.logo` to `"approved"` and `approval.products` to `"approved"`.
