import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order, upgradeSave } from "../../../src/game/core/engine.js";
import {
  dist,
  land,
  near,
  stats,
  type Game,
} from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";
import { migrate, fish } from "../../../src/game/environment/whales.js";

test("old saves gain reproducible pods, which move through open water and obey fog", () => {
  const g = create(8, [0, 1, 2, 3]);
  const old = JSON.parse(JSON.stringify(g)) as Game;
  delete old.whales;
  upgradeSave(old);
  assert.deepEqual(g.whales, old.whales);
  const view = perspective(g, 0);
  assert.ok(view.whales!.length < g.whales!.length);
  assert.ok(view.whales!.every((p) => view.sight!.clear.includes(p)));
  for (let t = 2; t <= 40; t++) {
    const before: number[] = [...g.whales!];
    g.turn = old.turn = t;
    migrate(g);
    migrate(old);
    assert.deepEqual(g.whales, old.whales);
    assert.equal(new Set(g.whales).size, before.length);
    assert.ok(
      g.whales!.every((p, i) => !land(g, p) && dist(p, before[i]) <= 1),
    );
  }
});

test("fishing resolves once at turn end before migration, caps at capacity and never stacks", () => {
  const g = create(12, [0, 1, 2, 3], { weather: "calm" });
  const s = g.ships[0],
    cap = stats(s).cap;
  g.whales = [s.p, near(s.p)[0]];
  s.food = cap - 11;
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(s.food, cap - 3);
  assert.ok(perspective(g, 0).log.some((l) => l.includes("netted fish")));
  assert.ok(!perspective(g, 1).log.some((l) => l.includes("netted fish")));
  g.whales = [s.p];
  fish(g);
  assert.equal(s.food, cap);
  s.food = 1;
  g.storms = [{ p: s.p, starts: 2, ends: 4, radius: 1 }];
  fish(g);
  assert.equal(s.food, 1);
  g.whales = [];
  fish(g);
  assert.equal(s.food, 1);
});
