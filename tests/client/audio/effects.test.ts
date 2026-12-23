import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignCues, liveCues } from "../../../src/client/audio/effects.js";
import { create, order } from "../../../src/game/core/engine.js";
import { cell, ports } from "../../../src/game/core/world.js";
import { deploy } from "../../../src/game/combat/tactics.js";

test("campaign audio follows confirmed changes for this player only", () => {
  const g = create(64, [0, 1, 2, 3]),
    s = g.ships[0];
  Object.assign(g.players[0], { gold: 5000, wood: 2000 });
  let prev = structuredClone(g);
  order(g, 0, { type: "sail", id: s.id, target: cell(14, 14) });
  assert.deepEqual(campaignCues(prev, g, 0), ["sail"]);
  assert.deepEqual(campaignCues(prev, g, 1), []);
  prev = structuredClone(g);
  order(g, 0, { type: "improve", id: ports(g, 0)[0].p, work: "sawmill" });
  assert.deepEqual(campaignCues(prev, g, 0), ["build"]);
  assert.deepEqual(campaignCues(prev, g, 1), []);
  prev = structuredClone(g);
  const refit = () =>
    order(g, 0, {
      type: "refit",
      id: s.id,
      target: 0,
      serial: s.members[0].serial,
      tech: "carriages",
    });
  refit();
  assert.deepEqual(campaignCues(prev, g, 0), ["upgrade"]);
  prev = structuredClone(g);
  assert.throws(refit);
  assert.deepEqual(campaignCues(prev, g, 0), []);
});

test("manual combat plays a volley once and distinguishes impacts from sinking", () => {
  const g = create(64, [0, 1]);
  const old = deploy([g.ships[0], g.ships[4]]);
  const battle = structuredClone(old);
  battle.time--;
  battle.units[0].service!.shots += 3;
  battle.units.at(-1)!.hp--;
  assert.deepEqual(liveCues(undefined, battle), []);
  assert.deepEqual(liveCues(old, battle), ["cannon", "impact"]);
  assert.deepEqual(liveCues(battle, battle), []);
  assert.deepEqual(liveCues(battle, old), []);
  battle.units.at(-1)!.hp = 0;
  assert.deepEqual(liveCues(old, battle), ["cannon", "sink"]);
});
