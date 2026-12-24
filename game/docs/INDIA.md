# Explore India

Scripts named here without `game/` in front are in the game's first repository, `great-indian-auto-chaos`.

Every state and union territory (28 + 8) can be chosen and driven. There are 101 cities and places plus the first road, "Highway Fields". Nothing is locked.

## What is really different

| Part | Where | Note |
| --- | --- | --- |
| Map | `game/web/game/india/` | Real outlines, 36 areas, 29 KB zipped. Mouse, touch and keyboard |
| Places | `game/packages/game-core/src/places/` | Plain data. 18 kits hold what similar places share, each city overrides what is its own |
| Road | `course.ts` | Bends, grip, gaps between obstacles, mix, local obstacle shapes, crossing animals, two special stretches (narrow bridge, roundabout, market) |
| Look | `scene/{theme,land,weather,road,decor}.ts` | Sky, horizon, land, water, trees, houses, stalls, traffic, weather, one landmark per place |
| Sound | `audio/engine.ts` | Rain, wind, sea, city or birds under the same music |
| Mission | `missions` in each city | One of seven kinds, counted by the server |

**Honest limits.** Places in the same kit are relatives: Surat and Vadodara share houses and trees and differ in landmark, mission, road and texts. A landmark is a small, own drawing "inspired by" the real one, never a copy. It is no driving simulator: every road has the same length and three lanes. The landmark, texts and signs need a look by people who know each place, above all the signs in local scripts.

## Playing together

The host's proposal is their vote. Everybody can vote for another place. Most votes win and the host decides a tie. The server counts, checks the place against its own list and builds the road from it. A new place takes back everybody's "ready". A challenge keeps the place of the run it is about.

## Levels

Level 2 and 3 have shorter gaps and more rows with two lanes blocked (`RULES.difficulty`). Rows never come closer than the room one lane change needs with Turbo. Simulated crews, 24 roads in each place:

| Level | First-timers arrive | Regulars arrive | First-timers finish the mission | Regulars finish the mission |
| --- | --- | --- | --- | --- |
| 1 Easy going | 90% | 100% | 53% | 84% |
| 2 Bumpy | 83% | 97% | 60% | 87% |
| 3 Total chaos | 65% | 94% | 50% | 88% |

Repeat with `PLACES=1 npx tsx tools/balance.mts 24`. The missions with two clean special stretches are out of reach for simulated first-timers.

## Adding a city

1. Add an entry to `west_north.ts` or `south_east.ts`: id, name, position, texts, landmark, mission. Anything left out comes from the state and its kit.
2. `npx vitest run` proves that the road can be driven, the mission can be done and every model is in a file the place loads.
3. Take its picture: `npx tsx tools/place-pictures.mjs http://localhost:3000 the-id` and add the credit line.

A new road changes no old one, because each road is drawn from the seed and the place id. Changing a kit does, so raise `RULES.version` after a release.

## Campaign journey

`journey.ts` holds only what is known: from Kanyakumari to Kashmir. No stop, date or progress is made up. NoKlu fills in `stops`, `when`, `reached`, and sets `confirmed`.

## Sources

Outlines: DataMeet India community, CC BY 4.0, simplified by `tools/india-map.mjs`. They follow the official Survey of India outline as DataMeet publishes it. Have it checked before a public launch: India has rules about how its borders are shown.
All models, sounds and pictures are made by the scripts in this repository. The site "vgup.sh" from the brief could not be verified and was not used.
