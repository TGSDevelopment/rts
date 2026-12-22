# Blackwake: instructions for agents

Read `docs/ARCHITECTURE.md` before adding or moving files. It holds the folder map, dependency rules and a table of where new code goes.

## Layout rules

- Put every new file in its feature folder. Never add source, test, asset or doc files to the repository root or directly in `src/`, `tests/` or `public/`.
- `src/game/` is the shared simulation. It must not use the DOM, browser storage or Node APIs, and must not import from `src/client/` or `src/server/`.
- `src/client/` is browser-only and `src/server/` is Node-only. Neither imports the other.
- Tests mirror `src/`: `tests/game/`, `tests/client/` and `tests/server/` hold `<module>.test.ts` files, and Playwright scenarios go in `tests/e2e/`. `npm test` runs every `tests/**/*.test.ts`, so new tests need no registration.
- Assets go in `public/images/`, `public/images/paintings/`, `public/audio/music/` and `public/css/`. Load them with page-relative paths such as `images/desk.png`, or `url(../images/desk.png)` from CSS.
- The server and the Pages build serve files by walking these folders (`src/server/assets.ts`). Never add hand-maintained file lists.
- Imports use relative paths with a `.js` extension, as NodeNext ESM requires: `import { create } from "../core/engine.js"`.
- When you add, move or rename a module, update the folder map in `docs/ARCHITECTURE.md` in the same change.

## Before you finish

- Run `npm test`. For UI changes also run `npm run test:browser`, and `npm run test:audio` for sound changes.
- When a change adds or changes a player-facing feature, update its entry in `src/client/menu/roadmap.ts`.
- Record new art prompts in `docs/ART.md` and music sources in `docs/AUDIO.md`.
