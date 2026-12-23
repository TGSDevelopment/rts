# Contributing to Blackwake

These are the engineering standards for everyone who changes this repository, people and AI agents alike. Blackwake is built to keep growing, so each change should leave the code easier to extend than it was. Where to put files is in [ARCHITECTURE.md](ARCHITECTURE.md).

## Workflow

1. **Start from the latest `main` on a branch of your own.** Name it `<type>/<topic>`, where type is `feature`, `fix`, `refactor`, `test`, `docs` or `chore`: for example `feature/convoy-escorts`. Several agents often work at once, so use a separate git worktree for each task rather than switching branches in a shared checkout:
   ```
   git fetch origin
   git worktree add .worktrees/convoy-escorts -b feature/convoy-escorts origin/main
   ```
2. **Make one focused change.** Keep refactors and behaviour changes in separate commits, so review can confirm a refactor changes nothing.
3. **Write commit messages in the house style:** a capitalised imperative summary of what changes for players or developers, up to about 72 characters, then a body explaining why when it isn't obvious. For example, "Let governors queue replacement crews".
4. **Run `npm run check`.** Also run `npm run test:browser` for UI changes and `npm run test:audio` for sound changes.
5. **Push the branch and open a pull request** with `gh pr create`, filling in the template. CI runs on it.
6. **Fix every CI failure** by changing the code, never the checks. If `main` moved on, merge or rebase `origin/main` and push again: the ruleset only accepts branches that are up to date.
7. **The maintainer merges.** Agents never merge their own pull requests.

`main` is protected by the `main` ruleset. It accepts changes only through pull requests whose `Check` and `Browser tests` jobs pass, and it rejects force pushes and deletion. Every merge to `main` redeploys the game to GitHub Pages, after CI passes again on `main`.

## The checks

`npm run check` runs everything below except the browser suites. CI runs all of it on every pull request.

| Gate | Command | What it protects |
| --- | --- | --- |
| Formatting | `npm run format:check` (fix: `npm run format`) | Prettier style and LF line endings everywhere, so diffs show only real changes. |
| Lint | `npm run lint` (fix: `npm run lint:fix`) | typescript-eslint strict type-checked rules, layer boundaries, determinism, and the size and shape limits below. |
| Types | `npm run typecheck` | Strict TypeScript across the project, plus one pass per layer: `game/` without DOM or Node types, `client/` without Node, `server/` without the DOM. |
| Dead code | `npm run deadcode` | knip: no unused files, exports or dependencies. Delete what nothing uses instead of keeping it "for later". |
| Copied code | `npm run duplicates` | jscpd: no block of six or more lines repeated in `src/`. Extract a shared function instead. |
| Unit tests | `npm run test:coverage` | Every `tests/**/*.test.ts`, with `src/game/` coverage floors of 95% lines, 90% branches and 93% functions. |
| Browser tests | `npm run test:browser`, `npm run test:audio` | Playwright scenarios against the real server: campaign, combat, lobby, saves and sound. |
| Pages build | `npm run pages` | The static site builds from the same file list the server uses. |

Don't weaken a gate to get a change through. Lowering a threshold, turning off a rule, adding an `eslint-disable` comment, editing `eslint-suppressions.json` by hand or skipping a test all need the maintainer's explicit agreement in the pull request. If a rule is wrong for a case, explain why in the pull request and propose the narrowest exception.

### Grandfathered findings

Code written before these rules has 400-odd lint findings, recorded per file and rule in `eslint-suppressions.json`. New code gets no such allowance: any new violation fails lint, even in a file that already has suppressions. The file may only shrink:

- When you fix a recorded violation, run `npm run lint:prune` and commit the smaller file. Lint fails until you do, so the baseline never overstates the debt.
- Never run `eslint --suppress-all` or `--suppress-rule` to make an error go away.
- `npm run debt` lists the remaining findings, worst files first.

## Size and shape limits

Lint enforces these for everything in `src/`. Tests are exempt from the size limits so scenarios stay readable.

| Limit | Value | When you hit it |
| --- | --- | --- |
| Lines per module (`max-lines`) | 500, not counting blanks and comments | Split the module by responsibility inside its feature folder. |
| Lines per function (`max-lines-per-function`) | 80 | Extract named steps. |
| Cyclomatic complexity (`complexity`) | 15 | Replace branching with lookup tables or smaller functions. |
| Nesting depth (`max-depth`) | 4 | Return early, or extract the inner block. |
| Parameters (`max-params`) | 5 | Pass an options object. |
| Nested callbacks (`max-nested-callbacks`) | 4 | Name the inner callbacks. |

A module that is already over the line limit has one grandfathered `max-lines` finding, so lint can't stop it from growing. Don't let it grow anyway: put new code for an oversized module in a new module beside it.

## Design principles

- **Keep the simulation pure.** Rules live in `src/game/` as functions of the game state and the order being applied. They never read the DOM, storage, the network, the clock or `Math.random()`. Randomness comes from `rng(seed)` and time arrives as a parameter, so any campaign can be replayed and tested exactly.
- **The server is the authority.** Treat every message from a browser as untrusted. Validate type, range and ownership in the engine before acting on it, and send each seat only what it may see (`core/sight.ts`).
- **Data over branching.** Ships, buildings, refits, studies, officers and roadmap entries are typed tables. Add content by adding rows, and give new systems the same shape instead of chains of `if` statements on names.
- **Type the boundaries.** Use no `any`. Parse `JSON.parse` results and network messages as `unknown`, and narrow them with checks or a small parser before use. Most of the grandfathered `no-unsafe-*` findings are messages that skip this step.
- **Saves outlive releases.** When you change the shape of `Game`, extend `upgradeSave` in `core/engine.ts` so older saves still load, and add a test that upgrades an old save.
- **One owner per idea.** Before writing a helper, search for an existing one. Before copying a block, extract it. Shared client helpers belong in `client/ui/` or `client/ui/widgets/`, and shared rules in the `game/` module that owns the concept.
- **Name things for the domain.** Use the game's own words (fleet, port, refit, dispatch). Avoid generic names like `utils`, `helpers`, `manager` or `data`.
- **Comment the why.** Explain intent, constraints and non-obvious rules. Don't narrate what the next line does.

## Tests

- Every rule or engine change comes with unit tests in the mirrored folder: `src/game/fleet/refit.ts` is tested in `tests/game/fleet/refit.test.ts`.
- Every bug fix comes with a test that fails without the fix.
- Test behaviour through public functions, such as creating a game, applying orders and asserting the state, rather than private details. That way a refactor doesn't break the tests.
- UI flows that matter to players get a Playwright step in `tests/e2e/`.
- Keep tests deterministic: fixed seeds, no real timers and no network beyond the local test server.

## Refactoring

Refactoring is part of every change, not a separate project:

- **Leave touched code better.** When you change a function that breaks a limit or has grandfathered findings, fix what you reasonably can in that function and prune the baseline.
- **Refactor before extending.** If a feature needs a change to a module that is already too large or tangled, first split or simplify it in its own commit, with tests passing, then add the feature.
- **Pin behaviour first.** If the code you are about to restructure has no tests, add tests that capture its current behaviour before moving it.
- **Move, then change.** When splitting a module, move code unchanged in one commit and edit it in the next, so the move is easy to review.
- **Update the map.** When you add, move, rename or split a module, update the folder map in `docs/ARCHITECTURE.md` in the same pull request.

The biggest debts, from `npm run debt`, are:

- `client/main.ts`: connection, state, input and screen wiring in one file.
- `server/main.ts`: untyped room messages.
- `game/core/engine.ts`: order handling and turn resolution together.
- `client/render/map.ts`: canvas drawing.

Good first refactors include splitting `client/main.ts` by concern (connection, input, screen routing), typing the server's message parser, and moving order handlers out of `engine.ts` into the feature folders that own them.

## Player-facing changes

- Update the feature's entry in `src/client/menu/roadmap.ts`.
- Record new art prompts in `docs/ART.md` and music sources in `docs/AUDIO.md`.
- Update the relevant section of `README.md` when a player-visible rule changes.
