# Blackwake: instructions for agents

Blackwake is built to keep growing. Write every change so the next one is easier. Two documents hold the detail, and you must follow both:

- `docs/ARCHITECTURE.md`: the folder map, the layer rules and where new code goes. Read it before adding or moving files.
- `docs/CONTRIBUTING.md`: the workflow, the checks, the size limits, the design principles and the refactoring policy.

## Git and GitHub

- Never commit or push to `main`. Work on a `<type>/<topic>` branch from the latest `origin/main`, in a git worktree of your own (for example `.worktrees/<topic>`), because other agents share this checkout.
- Ship through a pull request (`gh pr create`) that fills in the template. CI must pass. Fix failures in the code, then push again.
- Never merge a pull request, never bypass or edit the `main` ruleset, and never force-push to `main`. The account you run as may have admin rights. Don't use them.
- Commit and push only when the user asks. Keep refactors and behaviour changes in separate commits.

## Code quality gates

- Run `npm run check` before every push. Also run `npm run test:browser` for UI changes and `npm run test:audio` for sound changes.
- Never weaken a gate to pass. Don't lower thresholds, disable rules, add `eslint-disable` comments, hand-edit or regrow `eslint-suppressions.json`, or skip tests without the user's explicit approval.
- `eslint-suppressions.json` only shrinks. After fixing a recorded violation, run `npm run lint:prune`.
- Respect the limits: modules of 500 lines, functions of 80, complexity 15, nesting depth 4, 5 parameters. When code you need to change is over a limit, refactor it first, in its own commit.
- No `any`. Parse untrusted input as `unknown` and narrow it.
- No copied blocks and no unused code. Extract shared code, and delete what nothing uses.

## Layout rules

- Put every new file in its feature folder. Never add source, test, asset or doc files to the repository root or directly in `src/`, `tests/` or `public/`.
- `src/game/` is the shared, deterministic simulation. It must not use the DOM, browser storage, Node APIs, `Math.random()` or `Date.now()`, and must not import from `src/client/` or `src/server/`.
- `src/client/` is browser-only and `src/server/` is Node-only. Neither imports the other.
- Tests mirror `src/` folder for folder: `src/game/combat/salvo.ts` is tested in `tests/game/combat/salvo.test.ts`. Playwright scenarios go in `tests/e2e/`. `npm test` runs every `tests/**/*.test.ts`, so new tests need no registration.
- Assets go in `public/images/`, `public/images/paintings/`, `public/audio/music/` and `public/css/`. Load them with page-relative paths such as `images/desk.png`, or `url(../images/desk.png)` from CSS.
- The server and the Pages build serve files by walking these folders (`src/server/assets.ts`). Never add hand-maintained file lists.
- Imports use relative paths with a `.js` extension, as NodeNext ESM requires: `import { create } from "../core/engine.js"`.
- When you add, move, rename or split a module, update the folder map in `docs/ARCHITECTURE.md` in the same change.

## Before you finish

- Every rule change has unit tests, and every bug fix has a regression test.
- When a change adds or changes a player-facing feature, update its entry in `src/client/menu/roadmap.ts`.
- Record new art prompts in `docs/ART.md` and music sources in `docs/AUDIO.md`.
