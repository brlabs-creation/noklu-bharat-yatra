# NoKlu Bharat Yatra

Campaign and pre-order site. Next.js App Router, React, TypeScript, Tailwind CSS v4. Dares and live updates run on Supabase.

```bash
npm install
npm run dev
```

This also starts the game server, on port 2567. `npm run dev:web` starts the website alone. It works with no accounts or keys. Open:

- `/` the home page
- `/game` the game: see [game/README.md](game/README.md)
- `/states` every state of every part, one at a time, with sample data
- `/design-system` every token and component

## Preview and live

The site has two modes, fixed when it is built.

| | Preview | Live |
| --- | --- | --- |
| Turned on by | `npm run dev`, or a build with `SITE_PREVIEW=1` | Any other build |
| Unconfirmed facts | Shown, marked "Sample" | Left out. The page says they are coming |
| `/states` and `/design-system` | Open | 404 |
| Search engines | Kept out | Allowed once `SITE_URL` is set |

A fact in `src/content/campaign.ts` marked `sample: true` never reaches the live site, except the route plan, which is marked as a plan there. When NoKlu confirms it, put in the real value and set `sample: false`.

## Environment variables

None are needed to run it. Copy `.env.example` to `.env.local` to connect a database.

| Name | Secret? | What it does |
| --- | --- | --- |
| `SITE_URL` | No | The public address, such as `https://example.com`. Sets the canonical link and lets search engines in |
| `SITE_PREVIEW` | No | `1` shows samples in a production build. Leave it empty on the live site |
| `SUPABASE_URL` | No | The Supabase project's address |
| `SUPABASE_PUBLISHABLE_KEY` | No | Reads what the team has published |
| `SUPABASE_SECRET_KEY` | **Yes** | Checks orders and sends dares |
| `RATE_LIMIT_SECRET` | **Yes** | Hides visitors' addresses before they are stored for rate limiting |

The game has its own settings, all optional: [game/README.md](game/README.md).

## Changing content

- **The crew, day to day** (city, pre-order count, postcards, FAQs, dares): in Supabase, no code. See [docs/team-guide.md](docs/team-guide.md).
- **Product words, price, checkout link, legal pages:** in `src/content/campaign.ts`, then deploy.
- **Opening pre-orders:** set `preorder.url` to the approved checkout. Until then every pre-order button leads to the jellies section.

Without Supabase, everything comes from `campaign.ts`. With it, the count, route, milestones, postcards, FAQs and dares come only from the database.

## Deploying

1. Create a Supabase project. Run `supabase/migrations/0001_campaign.sql` in its SQL editor, then `supabase/seed.sql`.
2. Import this repository into Vercel. It needs no build settings.
3. Add the variables above. For Production, leave `SITE_PREVIEW` empty. For Preview, set it to `1`.
4. Without a game server, visitors can practise alone but not play together: see [game/README.md](game/README.md).
5. Deploy, then follow "Before launch" in the team guide.

Any Node host behind a proxy also works: `npm run build`, then `npm run start`. Without a proxy, visitors can fake their address, and only the limit per order still holds.

## Checks

| Command | What it does |
| --- | --- |
| `npm test` | Database access rules, dare limits, live mode showing no samples but the route plan, text rules |
| `npm run typecheck` | Route types, then `tsc` |
| `npm run test:game` | The game's rules, server, database and share cards |
| `npm run audit:assets` | Every file of the game has a credit and a checked licence |
| `npm run lint` | ESLint |
| `npm run check:contrast` | Fails if a colour pair drops below WCAG AA |
| `npm run check:shader` | Compiles the jelly shader against a real GPU device |
| `npm run build` | Production build |

The database tests run on Postgres inside Node (PGlite), so they need no Docker and no account.

`npm run assets` rebuilds the auto, packshots and checker in `public/assets` from the raw creative bundle and `assets-source/`. The bundle is 117 MB and stays out of git. `node scripts/social-image.mjs` redraws the picture shown when the link is shared.

## Where things live

```
src/
  app/                 routes, server actions for dares, robots, sitemap, social image
  components/
    preorder/          the pre-order bar in the header
    route/             the route map, and the road the auto drives along
    home/              hero, journey, paintwork, the way into the game, jellies, product cards
    cart/              how many boxes are in the cart
    dares/             dare box, painted plate, picture to share, dare wall
    journal/  faq/     postcards, questions
    not-found/         the fogged windscreen on the 404 page
    primitives/        buttons, badges, signs, fields and other shared pieces
    auto/              the real auto, and the version that honks
    layout/            header, footer, section
  content/campaign.ts  every campaign fact that lives in code
  lib/server/          reads and writes to Supabase, server only
  styles/              tokens.css, textures.css, one file for each big part
game/                  the game and its server, with their own README
supabase/              database set-up and starting rows
tests/                 database and server tests (others sit beside their code)
docs/                  team guide, founder decisions, asset register, screenshots
```

`design.md` holds the locked design rules. Read it before adding a page.

## Rules

- Colours and type sizes come from `src/styles/tokens.css`. Tailwind's own palette is switched off.
- No generated art, drawn pouches, invented logos or claims that are not on the pack.
- Components that run in the browser take unconfirmed content as props. Importing it would put it in the live site's scripts.
- Every new asset gets a row in `docs/asset-register.md`. Open questions go in `docs/founder-decisions.md`.

## Dependencies

| Package | Why | Licence |
| --- | --- | --- |
| `next`, `react`, `react-dom` | The site | MIT |
| `framer-motion` | The auto's drive, the plate's swing | MIT |
| `lucide-react` | Icons | ISC |
| `vgpu`, `@vgpu/wgsl` | The moving checker behind the hero, and the jelly on the design system page | MIT |
| `@electric-sql/pglite` | Postgres for the tests, and for the game on your own computer | Apache-2.0 |
| `three`, `@react-three/*`, `postprocessing`, `zustand`, `@colyseus/sdk`, `postgres`, `sharp`, `zod`, `uqr`, `@fontsource*` | The game only. The website's pages never load them | See `game/licenses/` |

## Going back to the first version

The look before the redesign is tagged `v1-sticker-checker`. Commit your work first, then:

```bash
git switch -c old-version v1-sticker-checker   # go back
git switch main                                # return
```

## Not built

- **Checkout.** NoKlu has not chosen a provider, so the cart stops with a note.
- **Analytics.** Nothing is tracked, in the game either. It needs NoKlu's approval first.
