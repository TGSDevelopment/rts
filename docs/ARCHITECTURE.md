# Architecture and project layout

Blackwake is a TypeScript game with three runtimes that share one rules engine:

- **Game** (`src/game/`): the simulation. The Node server, the browser's solo mode and the tests all run the same code.
- **Client** (`src/client/`): the browser game, including rendering, screens, menus and audio.
- **Server** (`src/server/`): the Node host for multiplayer rooms, saves and static files.

How to write and ship code in this layout is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Folder map

```
rts/
├─ src/
│  ├─ game/                  Simulation and rules. No DOM, no Node APIs.
│  │  ├─ core/               world.ts       types, factions, ship specs, map generation, hex navigation, rng
│  │  │                      engine.ts      game creation, order validation, turn resolution, save upgrades
│  │  │                      campaign.ts    campaign settings, objectives and victory standings
│  │  │                      sight.ts       fog of war and per-seat views
│  │  ├─ ai/                 rivals.ts      computer captains: strategy, expansion and fleet recruitment
│  │  ├─ islands/            colony.ts      population, mood, production, improvements, repair
│  │  │                      strategy.ts    island specialties, coastal defenses, fleet charters
│  │  │                      economy.ts     strategic resources, fleet upkeep and treasury
│  │  │                      production.ts  shipyard and barracks orders, throughput, supply ratings
│  │  ├─ fleet/              refit.ts       design trees, prerequisites, costs and stat bonuses
│  │  │                      fittings.ts    fitting catalog and individual effects
│  │  │                      training.ts    standing fleet exercises and experience limits
│  │  │                      captains.ts    officers, fleet and ship naming
│  │  │                      navies.ts      navy group membership and admiral assignments
│  │  │                      automation.ts  standing orders (explore, resupply)
│  │  │                      research.ts    studies, doctrine and campaign bonuses
│  │  ├─ combat/             tactics.ts     real-time ship battles and captain orders
│  │  │                      waters.ts      battlefield layout, wind and local conditions
│  │  │                      salvo.ts       Fog Salvo grid battles
│  │  │                      reports.ts     battle reports and odds
│  │  │                      recovery.ts    withdrawals, rescue priority, crew logs and returns
│  │  │                      exercise.ts    practice battles with custom fleets
│  │  ├─ diplomacy/          diplomacy.ts   treaties, truces and commercial pacts
│  │  │                      dispatches.ts  story dispatches with delayed outcomes
│  │  ├─ environment/        weather.ts     stationary and moving storms, forecasts and damage
│  │  │                      explorers.ts   public surveys and first-settlement rewards
│  │  │                      whales.ts      pod migration and fishing
│  │  └─ tsconfig.json       Type-checks game/ with neither DOM nor Node types
│  ├─ client/                Browser only.
│  │  ├─ main.ts             Entry point: connection, state, input and screen wiring
│  │  ├─ net/                local.ts       in-page stand-in for the server (solo and Pages build)
│  │  ├─ render/             map.ts         canvas sea view
│  │  │                      shores.ts      island illustrations, wildlife and discovery marks
│  │  │                      table.ts       captain's chart (paper map) and ledger
│  │  │                      helm.ts        battle selection and tactical camera
│  │  │                      battlefield.ts terrain and currents
│  │  │                      gunnery.ts     broadside animation and impact effects
│  │  ├─ ui/                 ui.ts          HUD, panels, shared HTML helpers, help text
│  │  │                      history.ts     historical readings and faction tactics
│  │  │  ├─ screens/         fleet.ts, navies.ts, harbor.ts, admiralty.ts, orders.ts, academy.ts (research),
│  │  │  │                   dispatch.ts, embassy.ts (diplomacy), workshop.ts (shipyards and governors)
│  │  │  └─ widgets/         charts.ts (analytics), resources.ts (resource icons), logbook.ts (history reader)
│  │  ├─ menu/               menu.ts        title screen
│  │  │                      roadmap.ts     Roadmap & news entries and page
│  │  │                      exercise.ts    battle simulator setup
│  │  │                      honors.ts      Hall of Fame and map replays
│  │  ├─ audio/              audio.ts       local mixer and volume settings
│  │  │                      score.ts       music selection, pauses and fades
│  │  │                      sea.ts         surf, open water and gull calls
│  │  │                      effects.ts     synthesized sound effects
│  │  └─ tsconfig.json       Type-checks client/ with DOM and without Node types
│  └─ server/                main.ts        HTTP and WebSocket host, rooms, saves
│                            assets.ts      every file a browser may load
│                            tsconfig.json  Type-checks server/ with Node and without DOM types
├─ tests/                    Mirrors src/ folder for folder.
│  ├─ game/<area>/           <module>.test.ts  rules and engine (node:test)
│  ├─ client/<area>/         <module>.test.ts  client logic that runs without a browser
│  ├─ server/                <module>.test.ts  rooms and WebSocket protocol
│  └─ e2e/                   *.mjs             Playwright scenarios against the real server
├─ public/                   Static files, served as-is.
│  ├─ index.html
│  ├─ css/                   style.css (layout and palette), cabin.css (title and HUD), folio.css (documents and dialogs)
│  ├─ images/                sprite sheets and textures
│  │  └─ paintings/          title and loading screen paintings
│  └─ audio/                 music/ for the score, sea/ for ambience
├─ docs/                     ARCHITECTURE.md, CONTRIBUTING.md, ART.md (art prompts),
│                            AUDIO.md (music credits), screenshots/
├─ scripts/                  pages.mjs (static site), debt.mjs (lint debt report), score.py (legacy arrangements)
├─ .github/                  workflows/ci.yml, dependabot.yml, pull request template
└─ Play.cmd                  Windows launcher
```

The repository root holds only tool configuration (`package.json`, `tsconfig.json`, `eslint.config.js`, `eslint-suppressions.json`, `knip.json`, `.jscpd.json`, Prettier, EditorConfig, Git and Node version files), `README.md`, `CLAUDE.md` and `Play.cmd`.

Generated folders are not committed: `dist/` (compiled output, mirrors `src/` and `tests/`), `site/` (Pages build), `coverage/`, `saves/` and `node_modules/`.

## Dependency rules

```
client ──▶ game ◀── server
```

- `src/game/` imports only from `src/game/`. It never touches `document`, `window`, `localStorage`, Node modules or anything in `client/` or `server/`. That keeps the simulation identical on the server, in the browser and in tests.
- `src/client/` may import from `game/`, never from `server/` or Node.
- `src/server/` may import from `game/`, never from `client/` or browser libraries.
- Inside `game/`, `core/world.ts` is the base layer. Feature folders may import `core/` and each other. Don't add import cycles: when two modules need each other's types, move the shared types to the lower module. `core/world.ts` still imports a few fleet and combat modules from before this rule; don't extend that.
- The simulation is deterministic: randomness comes from `rng(seed)` in `core/world.ts` and time is passed in, never read from `Math.random()` or `Date.now()`.

These rules are enforced, not just documented. ESLint (`no-restricted-imports`, `no-restricted-properties`) rejects forbidden imports and calls, and each layer's `tsconfig.json` removes the DOM or Node types it must not use. `npm run check` runs both.

## Where new code goes

| Adding | Put it in |
| --- | --- |
| A rule, order type or game system | `src/game/<area>/`. Create a new area folder when it fits none of `core`, `ai`, `islands`, `fleet`, `combat`, `diplomacy` or `environment`. |
| Computer opponent behaviour | `src/game/ai/` |
| A new screen or panel | `src/client/ui/screens/` |
| A reusable piece of UI (icon set, chart, control) | `src/client/ui/widgets/` |
| Canvas drawing or camera code | `src/client/render/` |
| Title screen, simulator or roadmap changes | `src/client/menu/` |
| Music or sound | `src/client/audio/`, with recordings in `public/audio/music/` or `public/audio/sea/` |
| Server-only behaviour | `src/server/` |
| Images | `public/images/` (paintings in `public/images/paintings/`). Record prompts in `docs/ART.md`. |
| Styles | `public/css/` |
| Tests | The `tests/` folder that mirrors the code: `src/game/combat/salvo.ts` is tested in `tests/game/combat/salvo.test.ts`. Browser scenarios go in `tests/e2e/`. |
| Build or content tools | `scripts/` |
| Developer documentation | `docs/` |

Nothing new goes in the repository root, `src/`, `tests/` or `public/` directly. File names are short lower camelCase nouns that say what the module owns (`dispatches.ts`, not `utils.ts` or `helpers.ts`).

## Module size

Modules hold one responsibility. Lint enforces the limits in [CONTRIBUTING.md](CONTRIBUTING.md#size-and-shape-limits). `client/main.ts`, `client/render/map.ts`, `client/ui/ui.ts`, `game/core/engine.ts` and a few others are over them. Their violations are grandfathered in `eslint-suppressions.json` and listed by `npm run debt`. Split them as described in [Refactoring](CONTRIBUTING.md#refactoring).

## Serving files

`src/server/assets.ts` serves everything under `public/`, plus the compiled `game/` and `client/` folders, with URLs that mirror those paths: for example `/images/desk.png` and `/client/main.js`. New files are served automatically. Do not add hand-written file lists. The GitHub Pages build (`scripts/pages.mjs`) copies the same list.

Browser code loads assets with paths relative to the page, such as `images/desk.png` or `audio/music/narrows.mp3`. CSS uses paths relative to `public/css/`, such as `url(../images/desk.png)`. Don't resolve asset URLs against `import.meta.url`, because the module's folder isn't the site root.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Clean build, then run the server on localhost:3000 |
| `npm run host` | The same, listening on the local network |
| `npm run check` | Every CI gate except the browser suites: formatting, lint, types, dead code, duplication, unit tests with coverage |
| `npm test` | Clean build, then every `tests/**/*.test.ts` |
| `npm run test:browser` | Playwright campaign, combat and lobby scenarios |
| `npm run test:audio` | Playwright audio playback and settings checks |
| `npm run format` | Rewrite files in Prettier style |
| `npm run lint:fix` | Apply automatic lint fixes |
| `npm run lint:prune` | Drop baseline entries for violations you fixed |
| `npm run debt` | List grandfathered lint findings, worst files first |
| `npm run pages` | Build the static site into `site/` |

CI (`.github/workflows/ci.yml`) runs the same checks plus both browser suites on every pull request and every push to `main`. The site deploys only from `main`, and only after all of them pass.
