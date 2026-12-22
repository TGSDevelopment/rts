// Lint rules for Blackwake. `npm run lint` runs them and CI blocks merges on
// any error. docs/CONTRIBUTING.md explains each group.
//
// Code written before these rules is grandfathered in eslint-suppressions.json.
// That file may only shrink: fix a violation, then run `npm run lint:prune`.
// Never add entries to it by hand or with --suppress-all.
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

// Layer boundaries from docs/ARCHITECTURE.md, enforced on every import.
const forbid = (...rules) => [
  "error",
  { patterns: rules.map(([group, message]) => ({ group, message })) },
];
const noClient = [
  ["**/client/**"],
  "Only src/client/ may import browser code.",
];
const noServer = [["**/server/**"], "Only src/server/ may import server code."];
const noNode = [["node:*", "ws"], "Node APIs belong in src/server/ only."];
const noBrowserLibs = [
  ["peerjs"],
  "Browser libraries belong in src/client/ only.",
];

export default tseslint.config(
  {
    ignores: [
      ".claude/",
      ".worktrees/",
      "dist/",
      "site/",
      "coverage/",
      "node_modules/",
      ".preview/",
      "saves/",
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      // House style: HTML is built from strings and numbers, and lookups that
      // the game state guarantees use `!`.
      "@typescript-eslint/restrict-plus-operands": [
        "error",
        { allowNumberAndString: true },
      ],
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true, allowBoolean: true },
      ],
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/no-confusing-void-expression": "off",
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            {
              from: "package",
              package: "node:test",
              name: ["test", "describe", "it", "suite"],
            },
          ],
        },
      ],
      // Size and shape: past these limits, split the module or function.
      "max-lines": [
        "error",
        { max: 500, skipBlankLines: true, skipComments: true },
      ],
      "max-lines-per-function": [
        "error",
        { max: 80, skipBlankLines: true, skipComments: true, IIFEs: true },
      ],
      complexity: ["error", 15],
      "max-depth": ["error", 4],
      "max-params": ["error", 5],
      "max-nested-callbacks": ["error", 4],
      eqeqeq: ["error", "smart"],
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  {
    files: ["src/game/**"],
    rules: {
      // The simulation must replay identically from a seed and a list of
      // orders, so it takes randomness and time from its inputs.
      "no-restricted-properties": [
        "error",
        {
          object: "Math",
          property: "random",
          message: "Use rng(seed) from core/world.ts.",
        },
        {
          object: "Date",
          property: "now",
          message: "Take the time as a parameter.",
        },
      ],
      "no-restricted-imports": forbid(
        noClient,
        noServer,
        noNode,
        noBrowserLibs,
      ),
    },
  },
  {
    files: ["src/client/**"],
    rules: { "no-restricted-imports": forbid(noServer, noNode) },
  },
  {
    files: ["src/server/**"],
    rules: {
      "no-restricted-imports": forbid(noClient, noBrowserLibs),
      "no-console": "off",
    },
  },
  {
    // Tests describe whole scenarios; keep them readable rather than short.
    files: ["tests/**"],
    rules: {
      "max-lines": "off",
      "max-lines-per-function": "off",
      "max-nested-callbacks": "off",
      complexity: "off",
    },
  },
  {
    files: ["**/*.mjs", "**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
    rules: { "no-console": "off" },
  },
  {
    // Playwright callbacks run inside the page.
    files: ["tests/e2e/**"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
