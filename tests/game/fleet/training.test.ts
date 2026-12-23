import assert from "node:assert/strict";
import { test } from "node:test";
import { create, order, upgradeSave } from "../../../src/game/core/engine.js";
import { stats, type Game } from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";

function end(g: Game) {
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
}
test("standing exercises train each idle crew once, pause for movement, and survive saves", () => {
  const g = create(37, [0, 1, 2, 3], { weather: "calm" }),
    s = g.ships[0],
    id = s.id;
  const toggle = { type: "exercise", id, enabled: true };
  assert.throws(() => order(g, 1, toggle));
  assert.throws(() => order(g, 0, { type: "exercise", id }));
  s.explore = true;
  assert.throws(() => order(g, 0, toggle));
  delete s.explore;
  const start = s.food;
  s.food = 0;
  assert.throws(() => order(g, 0, toggle), /Resupply/);
  s.food = start;
  s.members[1].xp = 75;
  order(g, 0, toggle);
  assert.throws(() => order(g, 0, { type: "explore", id, enabled: true }));
  order(g, 0, { ...toggle, enabled: false });
  order(g, 0, toggle);
  order(g, 0, toggle);
  assert.equal(
    perspective(g, 1).ships.find((v) => v.id === id)?.training,
    undefined,
  );
  end(g);
  assert.equal(s.food, start - stats(s).burn);
  assert.deepEqual(
    s.members.map((h) => h.xp),
    [2, 75, 2],
  );
  assert.equal(s.members[0].service?.drills, 1);
  assert.equal(s.members[0].service.wins, 0);
  order(g, 0, { type: "sail", id, target: s.p - 1 });
  assert.throws(() => order(g, 0, toggle), /movement/);
  end(g);
  assert.match(s.autoNote!, /paused/);
  assert.equal(s.members[0].xp, 2);
  const copy = structuredClone(g);
  upgradeSave(copy);
  end(copy);
  assert.equal(copy.ships[0].members[0].xp, 4);
});
test("drills open the first specialization after five turns, never pass 40 or spend XP", () => {
  const g = create(41, [0, 1, 2, 3]),
    s = g.ships[3],
    id = s.id,
    h = s.members[0];
  const install = (tech: "carriages" | "optics") =>
    order(g, 0, { type: "refit", tech, target: 0, serial: h.serial, id });
  install("carriages");
  order(g, 0, { type: "exercise", enabled: true, id });
  for (let j = 0; j < 4; j++) end(g);
  assert.throws(() => install("optics"), /10 XP/);
  end(g);
  install("optics");
  assert.equal(h.xp, 10);
  h.xp = 39;
  end(g);
  assert.equal(h.xp, 40);
  assert.equal(s.training, false);
  assert.throws(
    () => order(g, 0, { type: "exercise", enabled: true, id }),
    /limit/,
  );
});
