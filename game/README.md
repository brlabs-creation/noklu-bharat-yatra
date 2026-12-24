# The Great Indian Auto Chaos

The website's game: four friends, one auto, one jelly on the roof. It is part of the same Next.js site and opens at `/game`.

| Address | What it is |
| --- | --- |
| `/game` | The game's front page |
| `/game/play` | Make or join a room, or practise alone |
| `/game/explore` | The map: 101 cities to drive in |
| `/game/c/…` | A challenge from another crew |
| `/game/privacy` | What the game stores |

## Where things are

```
src/app/(game)/        the game's pages and their server addresses
game/web/              everything those pages are made of, and the game's own styles
game/packages/         the rules of the game, shared by the browser and the server
game/server/           the game server, needed to play together
game/migrations/       the game's database tables
game/tools/            tests in a real browser, set-up, credits check
game/licenses/         who made every picture, model and package
public/game/           pictures, clips, 3D models
```

The website and the game never load each other's styles: each has its own root layout.
Models and pictures are made by scripts in the game's first repository, `great-indian-auto-chaos`.

## Run it on your computer

```bash
npm install
npm run dev
```

This starts the website and the game server together, and makes the one secret they share. Open `http://localhost:3000/game`.
A phone on the same Wi-Fi can join at your computer's address. For the finished build: `npm run build`, `npm run build:game-server`, `npm run start:all`.

## Putting it online

| Part | Without it |
| --- | --- |
| The website | |
| **The game server**: one machine that stays on, with HTTPS and WebSockets. Vercel cannot run it | Practising alone and the map work. Rooms say the server cannot be reached |
| **A Postgres database** (the Supabase project will do) | Playing works. Challenges say they are not available |

1. Database: `DATABASE_URL=… npm run db:migrate`.
2. Make a secret: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. The website and the game server get the same `INTERNAL_SECRET`.
3. Game server: `npm ci`, `npm run build:game-server`, `npm start -w @auto-chaos/game-server`. Set `NODE_ENV=production`, `ALLOWED_ORIGINS` and `WEB_URL` (both the website's address, without `/game`), `INTERNAL_SECRET`, `TRUSTED_PROXIES`, and `DATA_DIR` on a disk that survives restarts. All settings: `game/server/.env.example`.
4. Website: `NEXT_PUBLIC_GAME_SERVER_URL`, `DATABASE_URL` and `INTERNAL_SECRET`, then build. The first is fixed when the site is built.
5. Check `/healthz` on the game server and `/game/api/health` on the website, then play a run on four devices.

## Running it

In the database's Table Editor:

- **A challenge has a bad crew name:** in `challenges`, set its `status` to `cancelled`. The link then says there is no challenge.
- **Stop new challenges:** in `settings`, add a row with key `challenges_enabled` and value `false`.

Nothing counts visitors. `NEXT_PUBLIC_GAME_COUNTS=1` turns on anonymous counting of steps such as "made a room". Only do that once NoKlu has agreed. The privacy page then says so.

## Checks

`npm run test:game` runs the game's unit tests, `npm run audit:assets` checks that every file has a credit.
The browser tests need the finished build running and Chrome installed:
`npm run game:e2e`, `game:crew`, `game:network`, `game:challenge`, `game:explore`, `game:screens`, `game:attack`, `game:failures`.

More: [multiplayer](docs/MULTIPLAYER.md), [the map and its cities](docs/INDIA.md), [look](docs/DESIGN_SYSTEM.md), [brand settings](docs/BRAND_ASSETS.md).

## Left out of the website

The first version had its own admin pages, campaign pages, QR codes and a leaderboard. The website has its own way to run the campaign, so they did not come along.
