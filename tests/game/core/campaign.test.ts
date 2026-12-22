import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order } from "../../../src/game/core/engine.js";
import {
  defaults,
  standings,
  settings,
  campaignWinner,
  chooseSeed,
} from "../../../src/game/core/campaign.js";
import { productivity } from "../../../src/game/islands/production.js";
import { equipRival, rivalry, aidRival } from "../../../src/game/ai/rivals.js";
import { ports } from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";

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

test("rivals compete for the chosen objective with the same starting resources and costs", () => {
  const g = create(897, [0], {
    goal: "trade",
    difficulty: "hard",
    economy: "advanced",
  });
  const port = ports(g, 1)[0];
  const other = g.ports[g.ports.indexOf(port) + 1];
  Object.assign(other, { owner: 1, level: 1 });
  const p = g.players[1];
  assert.equal(p.gold, g.players[0].gold);
  const { gold, wood } = p;
  equipRival(g, 1, [port, other]);
  assert.deepEqual(port.yard![0].kinds, ["trade"]);
  assert.equal(p.gold, gold - port.yard![0].gold);
  assert.equal(p.wood, wood - 22);
  assert.equal(p.accounts!.iron, 34);
  assert.equal(rivalry(g).expansion, 2);
  assert.equal(rivalry(create(9, [0], { difficulty: "easy" })).expansion, 6);
  assert.equal(rivalry(create(9, [0], { difficulty: "bogus" })).expansion, 4);
});
test("empire rivals can found a ninth port on turn two at Admiral difficulty", () => {
  const g = create(79, [0, 2, 3], { goal: "empire", difficulty: "hard" });
  const o = ports(g, 1)[0],
    next = g.ports[g.ports.indexOf(o) + 1];
  const scout = g.ships.find(
    (s) => s.owner === 1 && s.members[0].kind === "scout",
  )!;
  scout.p = next.p + 1;
  g.ships = [scout];
  for (const v of g.ports.filter((v) => v.owner === -1 && v !== next).slice(-7))
    Object.assign(v, {
      owner: 1,
      level: 1,
      pop: 35,
      happy: 65,
      morale: 60,
      works: {},
      history: [],
    });
  g.turn = 2;
  for (const i of [0, 2, 3]) order(g, i, { type: "end" });
  assert.equal(ports(g, 1).length, 9);
  assert.equal(next.owner, 1);
  assert.equal(g.winner, undefined);
});

test("rival tenders dispatch for a stranded ally and release the task after delivery", () => {
  const g = create(550, [0]),
    s = g.ships.find((v) => v.owner === 1 && v.members[0].kind === "supply")!;
  const friend = g.ships.find(
    (v) => v.owner === 1 && v.members[0].kind === "scout",
  )!;
  g.ships[0].food = 0;
  aidRival(g, s);
  assert.equal(s.restock, undefined);
  friend.food = 0;
  aidRival(g, s);
  assert.equal(s.shuttle?.target, friend.id);
  assert.equal(s.restock, 20);
  friend.food = 60;
  aidRival(g, s);
  assert.equal(s.shuttle, undefined);
});
