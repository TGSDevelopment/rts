import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order } from "../../../src/game/core/engine.js";
import {
  budget,
  closeBooks,
  ironFor,
  powderFor,
} from "../../../src/game/islands/economy.js";
import { perspective } from "../../../src/game/core/sight.js";
test("advanced budgets charge upkeep once, keep balances private and carry arrears", () => {
  const g = create(71, [0, 1, 2, 3], { economy: "advanced" }),
    p = g.players[0],
    a = p.accounts!;
  const b = budget(g, 0),
    cash = p.gold;
  assert.ok(b.upkeep > 0);
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(p.gold, cash + b.net);
  assert.equal(a.history.length, 1);
  assert.equal(a.iron, 36 + b.iron);
  assert.equal(a.powder, 18 + b.powder);
  assert.equal(perspective(g, 1).players[0].accounts, undefined);
  p.gold = 0;
  closeBooks(g, 0);
  assert.equal(a.arrears, b.upkeep);
  p.gold = 100;
  closeBooks(g, 0);
  assert.equal(p.gold, 100 - 2 * b.upkeep);
  assert.equal(a.arrears, 0);
});
test("iron is required before charging, refunded on cancellation and purchasable", () => {
  const g = create(71, [0], { economy: "advanced" }),
    p = g.players[0],
    a = p.accounts!,
    o = g.ports[0];
  const start = p.gold;
  a.iron = 0;
  const build = () => order(g, 0, { type: "build", id: o.p, kind: "brig" });
  assert.throws(build, /iron/);
  assert.equal(p.gold, start);
  order(g, 0, { type: "iron" });
  build();
  assert.equal(a.iron, 10 - ironFor(p, ["brig"]));
  order(g, 0, { type: "cancelJob", id: o.p, target: o.yard![0].id });
  assert.equal(a.iron, 10);
  assert.equal(p.gold, start - 60);
});
test("offensive powder checks happen before spending movement", () => {
  const g = create(71, [0], { economy: "advanced" }),
    p = g.players[0],
    s = g.ships[0],
    a = p.accounts!;
  const attack = () =>
    order(g, 0, { type: "attack", id: s.id, target: g.ships[4].id });
  const original = s.mp;
  a.powder = 0;
  assert.throws(attack, /powder/);
  assert.equal(s.mp, original);
  order(g, 0, { type: "powder" });
  attack();
  assert.equal(a.powder, 10 - powderFor(s));
  assert.ok(g.duel);
});
test("standard rules require no extra resources or upkeep", () => {
  const g = create(71, [0]);
  assert.equal(budget(g, 0).upkeep, 0);
  assert.equal(ironFor(g.players[0], ["line"]), 0);
  assert.throws(() => order(g, 0, { type: "iron" }));
});
