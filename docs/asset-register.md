# Asset register

Add a row before an asset ships. "Approved" means a founder has signed it off for the public site, not that it was supplied.

## On the site

Paths are inside `public/assets/` unless they start with another folder. "Bundle" is the supplied creative bundle.

| File | Used for | Source | Licence or permission | Approved for production? | Attribution | Notes and limits |
| --- | --- | --- | --- | --- | --- | --- |
| `auto/real-auto-rear.webp` | Hero, phone menu, route, stickers | Client's rear photo of the real auto (bundle) | NoKlu's own | No, confirm the repair below | None | A video still. The play button hid the feet of the painted "o" and "k" and part of the window; those were redrawn. Light evened out, background and wheels cut away. The tyres on the site are flat shapes. Sharp to about 630 px wide |
| `auto/real-auto-paint.webp` | Paint section, postcard sample | Client's front photo (bundle), cropped below its play button | NoKlu's own | No, stand-in | None | A video still, cropped to 560 px of real detail, so it looks a little soft on sharp screens |
| `products/pulp-fiction.webp`, `electric-currant.webp`, `cheeky-lychee.webp` | Jellies, stamps, stickers | Client packshots, 24 December 2026 | NoKlu's own | No, confirm these are the final packs | None | Studio background cut away. The packs themselves are untouched. 700 px wide |
| `assets-source/packshot-*.webp` | Source files, not served | Same packshots as supplied | NoKlu's own | Source only | None | 1117 x 1408 px |
| `brand/noklu-logo.svg` | Header, footer | Client-supplied artwork, traced to vector | NoKlu's own mark | No, needs the official vector | None | Traced from a 1080 px JPEG. Shape matches the artwork 99.5%. Colour is the artwork's own cobalt |
| `brand/noklu-logo-cream.svg` | Phone menu | Same trace, recoloured cream | NoKlu's own mark | No, confirm a cream version is allowed | None | |
| `assets-source/noklu-logo-artwork.jpg` | Source file, not served | Client-supplied | NoKlu's own | Source only | None | Kept so the trace can be redone |
| `src/app/icon.png` | Browser tab icon | The logo artwork, scaled down | NoKlu's own | No, a simpler mark would read better this small | None | 192 px |
| `src/app/opengraph-image.jpg` | Picture shown when the link is shared | Made by `scripts/social-image.mjs` from the auto photo, logo and checker above | NoKlu's own | No, same open points as the auto photo | None | 1200 x 630 px |
| `backgrounds/noklu-checker.svg` | Hero ground | Drawn in code after the logo artwork's background | NoKlu | No, confirm the pattern may be extended | None | Colours sampled from the artwork. Drawn wider than the original |
| `public/game/assets/images/loop.*` | Clip in the "Now you drive it" section | Recorded from a real run of the game | BR Labs | No, confirm | None | Six seconds, plays once when it comes into view |
| `src/components/route/india.ts` | The route map | DataMeet India community, Survey of India boundary, from the first NoKlu Bharat Yatra site | CC BY 4.0 | No, needs a border check | Under the map | Simplified |

Everything else in `public/game/` belongs to the game. Its credits, file by file, are in `game/licenses/ASSET_CREDITS.csv`.

## In the repo, no longer used

Nothing on the site points at these. They are kept until someone says to delete them; the `v1-sticker-checker` version has its own copies.

| File | Why it came off |
| --- | --- |
| `auto/noklu-auto.webp` | Generated picture, replaced by the real auto |
| `stickers/*.webp` (12) | Generated, and the bundle marks the sheet "reference only" |
| `products/*-reference.webp` | Small crops, replaced by the packshots |
| `textures/truck-border.svg` | Footer trim, dropped in the redesign |

## Fonts and code

| Item | Used for | Source | Licence | Approved? | Attribution | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Modak | Headlines, flavour names | Ek Type, Google Fonts | SIL OFL 1.1 | Licence yes, brand choice no | None on page | Also sets Hindi |
| Anek Latin | Reading text, buttons | Ek Type, Google Fonts | SIL OFL 1.1 | Licence yes, brand choice no | None on page | |
| Lucide icons | Menu, close, map pin | `lucide-react` | ISC | Yes | None on page | |
| SDF shader functions | Jelly on the design system page | vgpu registry 0.7.1 (Vercel), after Inigo Quilez | MIT | Yes | Notice kept in the file and in `LICENSE-vgpu` | |

## In the bundle, not for the site

| Asset | Why not |
| --- | --- |
| `02_ALL_GENERATED_VISUALS` | Mood boards with invented text, pouches, prices, flags and maps |
| `05_EARLIER_GAME_CONCEPT_MATERIAL` | Out of scope |
