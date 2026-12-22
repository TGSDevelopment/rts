import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order } from "../../../src/game/core/engine.js";
import {
  output,
  tier,
  commerce,
  founding,
  bombardment,
  studyTurn,
} from "../../../src/game/fleet/research.js";
import { productivity } from "../../../src/game/islands/production.js";
import { perspective } from "../../../src/game/core/sight.js";
import { rewards } from "../../../src/game/combat/reports.js";
test("faction research takes turns, stays private and unlocks only one doctrine", () => {
  const g = create(44, [0, 1, 2, 3]),
    p = g.players[0],
    o = g.ports[0];
  const original = productivity(g, o).yard;
  const doctrine = () => order(g, 0, { type: "doctrine", doctrine: "line" });
  const study = () => order(g, 0, { type: "study", study: "engineering" });
  assert.throws(doctrine);
  study();
  assert.throws(study);
  assert.equal(output(g, 0), 7);
  assert.equal(perspective(g, 1).players[0].research, undefined);
  assert.throws(() =>
    order(g, 1, { type: "study", study: "constructor" as never }),
  );
  for (let n = 0; n < 5; n++)
    for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(tier(p, "engineering"), 1);
  assert.equal(productivity(g, o).yard, original + 2);
  doctrine();
  assert.equal(productivity(g, o).yard, original + 6);
  assert.throws(() => order(g, 0, { type: "doctrine", doctrine: "raiders" }));
  study();
  for (let t = 0; t < 10; t++) studyTurn(g, 0, () => {});
  assert.equal(tier(p, "engineering"), 2);
  assert.throws(study);
});
test("naval policies reward loaded escorts, shore assault and small survivor groups", () => {
  const g = create(52, [0]),
    p = g.players[0];
  p.research = {
    levels: { navigation: 1, logistics: 1, gunnery: 2 },
    doctrine: "seapower",
  };
  assert.equal(commerce(p, 0, true), 0);
  assert.equal(commerce(p, 25, true), 47);
  p.research.doctrine = "expedition";
  assert.equal(founding(p), 50);
  assert.equal(bombardment(p), 35);
  p.research.doctrine = "raiders";
  assert.equal(
    rewards(g.ships[0], false, p, 2).gold,
    rewards(g.ships[0], false, p, 3).gold + 60,
  );
});
