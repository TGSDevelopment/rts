import { test } from "node:test";
import assert from "node:assert/strict";
import { exercise } from "../../../src/game/combat/exercise.js";
import { order, tick } from "../../../src/game/core/engine.js";
import { firingRange } from "../../../src/game/combat/tactics.js";
import { reach } from "../../../src/game/core/world.js";
test("practice supports asymmetrical fleets, captains, experience, wind, fog and all three modes", () => {
  const g = exercise({
    hull00: "brig",
    hull01: "line",
    hull10: "scout",
    officer0: "nelson",
    experience0: "120",
    wind: "180",
    visibility: "fog",
  });
  tick(g, 1);
  assert.equal(g.ships[0].members[0].captain, "nelson");
  assert.equal(g.ships[0].members[1].xp, 120);
  assert.equal(g.ships[1].members.length, 1);
  order(g, 0, { type: "manual" });
  const b = g.duel!.live!;
  assert.equal(b.wind, Math.PI);
  assert.equal(firingRange(b, b.units[0]), reach(b.units[0]) * 0.65);
  const other = exercise({});
  order(other, 0, { type: "salvo" });
  assert.ok(other.duel?.salvo);
  const third = exercise({});
  order(third, 0, { type: "fast" });
  assert.ok(third.winner !== undefined);
  assert.equal(third.reports?.length, 1);
});
