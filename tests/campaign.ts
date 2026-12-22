import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order } from "../src/engine.js";
import {
  defaults,
  standings,
  settings,
  campaignWinner,
  chooseSeed,
} from "../src/campaign.js";
import { productivity } from "../src/production.js";
import { perspective } from "../src/sight.js";

test("custom rules are bounded, reproducible and keep the scenario seed private", () => {
  assert.deepEqual(
    settings({ pace: "toString", density: 0, goal: "whatever" }),
    defaults,
  );
  assert.equal(chooseSeed(0, 444), 0);
  assert.equal(chooseSeed(-1, 444), 444);
  const g = create(987, [0], {
    weather: "calm",
    density: "sparse",
    resources: "scarce",
    pace: "fast",
  });
  const regular = create(987, [0]),
    dense = create(987, [0], { density: "dense" });
  assert.ok(
    dense.ports.length > regular.ports.length &&
      g.ports.length < regular.ports.length,
  );
  assert.equal(g.storms?.length, 0);
  assert.ok(g.players.every((p) => p.crew === 90));
  assert.equal(
    productivity(g, g.ports[0]).yard,
    2 * productivity(regular, regular.ports[0]).yard,
  );
  assert.deepEqual(g.ports, create(987, [0], { density: "sparse" }).ports);
  const view = perspective(g, 0);
  assert.equal(view.seed, 0);
  assert.deepEqual(view.rules, g.rules);
});
test("trade, navy and timed score select a single active winner and publish only objectives", () => {
  const g = create(71, [0, 1, 2, 3], { goal: "trade" });
  g.players[1].delivered = 1000;
  const view = perspective(g, 0);
  assert.equal(standings(view)[1], 1000);
  assert.equal(view.players[1].delivered, undefined);
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(g.winner, 1);
  g.rules = settings({ goal: "navy" });
  g.players[2].victories = 12;
  assert.equal(campaignWinner(g, [1, 2]), 2);
  g.rules = settings({ goal: "score" });
  assert.equal(campaignWinner(g, [1, 2]), undefined);
  g.turn = 61;
  assert.equal(campaignWinner(g, [1, 2]), 2);
  g.players[1].delivered = 3600;
  assert.equal(campaignWinner(g, [1, 2]), undefined);
  assert.equal(campaignWinner(g, [0]), 0);
});
