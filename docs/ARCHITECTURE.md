# Architecture and project layout

Blackwake is a TypeScript game with three runtimes that share one rules engine:

- **Game** (`src/game/`): the simulation. The Node server, the browser's solo mode and the tests all run the same code.
- **Client** (`src/client/`): the browser game, including rendering, screens, menus and audio.
- **Server** (`src/server/`): the Node host for multiplayer rooms, saves and static files.

## Folder map

```
rts/
├─ src/
│  ├─ game/                  Simulation and rules. No DOM, no Node APIs.
│  │  ├─ core/               world.ts     types, factions, ship specs, map generation, hex navigation
│  │  │                      engine.ts    game creation, order validation, turn resolution, AI, save upgrades
│  │  │                      diplomacy.ts  treaty offers, peace and trade benefits
│  │  │                      dispatches.ts  conditional story choices and results
│  │  │                      campaign.ts  campaign settings and victory standings
│  │  │                      rivals.ts    computer strategy and fleet recruitment
│  │  │                      sight.ts     fog of war and per-seat views
│  │  ├─ islands/            colony.ts    population, mood, production, improvements, repair
│  │  │                      economy.ts  optional strategic resources, fleet upkeep and treasury
│  │  │                      production.ts  shipyard and barracks orders, throughput, supply ratings
│  │  │                      strategy.ts  island specialties, coastal defenses, fleet charters
│  │  ├─ fleet/              refit.ts     upgrade tree and costs
│  │  │                      research.ts  studies, doctrine and campaign bonuses
│  │  │                      captains.ts  officers, fleet and ship naming
│  │  │                      automation.ts  standing orders (explore, resupply)
│  │  ├─ combat/             tactics.ts   real-time ship battles
│  │  │                      exercise.ts  isolated practice fleet setup
│  │  │                      salvo.ts     Fog Salvo grid battles
│  │  │                      reports.ts   battle reports and odds
│  │  └─ environment/        weather.ts   storms and forecasts
│  ├─ client/                Browser only.
│  │  ├─ main.ts             Entry point: connection, state, input and screen wiring
│  │  ├─ net/                local.ts     in-page stand-in for the server (solo and Pages build)
│  │  ├─ render/             map.ts       canvas sea view
│  │  │                      table.ts     captain's chart (paper map) and ledger
│  │  │                      helm.ts      battle selection and tactical camera
│  │  ├─ ui/                 ui.ts        HUD, panels, shared HTML helpers, help text
│  │  │  ├─ screens/         fleet.ts, harbor.ts, production.ts, academy.ts, dispatch.ts, embassy.ts, admiralty.ts, orders.ts
│  │  │  └─ widgets/         charts.ts (analytics), resources.ts (resource icons)
│  │  ├─ menu/               menu.ts      title screen
│  │  │                      exerciseMenu.ts  battle simulator setup
│  │  │                      honors.ts    campaign results and map replays
│  │  │                      roadmap.ts   Roadmap & news entries and page
│  │  └─ audio/              audio.ts     music and volume settings
│  │                         effects.ts   synthesized sound effects
│  └─ server/                main.ts      HTTP and WebSocket host, rooms, saves
│                            assets.ts    every file a browser may load
├─ tests/                    Mirrors src/.
│  ├─ game/                  *.test.ts    rules and engine (node:test)
│  ├─ client/                *.test.ts    client logic that runs without a browser
│  ├─ server/                *.test.ts    rooms and WebSocket protocol
│  └─ e2e/                   *.mjs        Playwright scenarios against the real server
├─ public/                   Static files, served as-is.
│  ├─ index.html
│  ├─ css/                   style.css
│  ├─ images/                sprite sheets and textures
│  │  └─ paintings/          title and loading screen paintings
│  └─ audio/music/           music tracks
├─ docs/                     ARCHITECTURE.md, ART.md (art prompts), AUDIO.md (music credits),
│                            screenshots/
├─ scripts/                  Build and content tools: pages.mjs (static site), score.py (music)
├─ .github/workflows/        CI: unit tests, then GitHub Pages deploy
└─ Play.cmd                  Windows launcher
```

Generated folders are not committed: `dist/` (compiled output, mirrors `src/` and `tests/`), `site/` (Pages build), `saves/` and `node_modules/`.

## Dependency rules

```
client ──▶ game ◀── server
```

- `src/game/` imports only from `src/game/`. It never touches `document`, `window`, `localStorage`, Node modules or anything in `client/` or `server/`. That keeps the simulation identical on the server, in the browser and in tests.
- `src/client/` may import from `game/`, never from `server/`.
- `src/server/` may import from `game/`, never from `client/`.
- Inside `game/`, `core/world.ts` is the base layer. Feature folders may import `core/` and each other, but avoid cycles.

## Where new code goes

| Adding | Put it in |
| --- | --- |
| A rule, order type or game system | `src/game/<area>/`. Create a new area folder when it doesn't fit `core`, `islands`, `fleet`, `combat` or `environment`. |
| A new screen or panel | `src/client/ui/screens/` |
| A reusable piece of UI (icon set, chart, control) | `src/client/ui/widgets/` |
| Canvas drawing or camera code | `src/client/render/` |
| Title screen or roadmap changes | `src/client/menu/` |
| Music or sound | `src/client/audio/`, with tracks in `public/audio/music/` |
| Server-only behavior | `src/server/` |
| Images | `public/images/` (paintings in `public/images/paintings/`). Record prompts in `docs/ART.md`. |
| Styles | `public/css/` |
| Tests | The `tests/` folder that mirrors the code, as `<module>.test.ts`. Browser scenarios go in `tests/e2e/`. |
| Build or content tools | `scripts/` |
| Developer documentation | `docs/` |

Nothing new goes in the repository root, `src/`, `tests/` or `public/` directly. Keep files focused. When a module grows past roughly 800 lines or takes on a second job, split it inside its folder. `client/main.ts`, `client/render/map.ts`, `game/core/engine.ts` and `client/ui/ui.ts` are already past that size, so split them when you next make large changes to them.

## Serving files

`src/server/assets.ts` serves everything under `public/`, plus the compiled `game/` and `client/` folders, with URLs that mirror those paths: for example `/images/desk.png` and `/client/main.js`. New files are served automatically. Do not add hand-written file lists. The GitHub Pages build (`scripts/pages.mjs`) copies the same list.

Browser code loads assets with paths relative to the page, such as `images/desk.png` or `audio/music/narrows.mp3`. CSS uses paths relative to `public/css/`, such as `url(../images/desk.png)`. Don't resolve asset URLs against `import.meta.url`, because the module's folder isn't the site root.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Clean build, then run the server on localhost:3000 |
| `npm run host` | The same, listening on the local network |
| `npm test` | Clean build, then every `tests/**/*.test.ts` |
| `npm run test:browser` | Playwright campaign, combat and lobby scenarios |
| `npm run test:audio` | Playwright audio playback and settings checks |
| `npm run pages` | Build the static site into `site/` |

Every push to `main` runs `npm test` and deploys the Pages build.
