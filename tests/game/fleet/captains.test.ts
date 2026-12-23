import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  order,
  tick,
  upgradeSave,
} from "../../../src/game/core/engine.js";
import { posting, roster } from "../../../src/game/fleet/captains.js";
import { sightRange, battleRepair } from "../../../src/game/fleet/refit.js";
import {
  cell,
  hull,
  power,
  reach,
  reloadTime,
  turnRate,
  campaignSpeed,
  consumption,
  type Game,
} from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";

test("registry validates ownership, names, registry numbers and single postings", () => {
  const g = create(3, [0, 1]);
  const [s, other] = g.ships;
  const id = s.id,
    serial = s.members[0].serial;
  const post = { type: "captain", id, serial, captain: "nelson" as const };
  assert.throws(() => order(g, 1, post));
  assert.throws(() =>
    order(g, 0, { ...post, serial: other.members[0].serial }),
  );
  assert.throws(() =>
    order(
      g,
      0,
      JSON.parse('{"type":"captain","id":1,"serial":1,"captain":"__proto__"}'),
    ),
  );
  for (const name of ["<b>danger</b>", 'aa"bb', " ", "a".repeat(31)]) {
    assert.throws(() => order(g, 0, { type: "renameFleet", id, name }));
    assert.throws(() => order(g, 0, { type: "renameShip", id, serial, name }));
  }
  order(g, 0, post);
  assert.throws(() =>
    order(g, 0, { ...post, id: other.id, serial: other.members[0].serial }),
  );
  assert.equal(posting(g, 0, "nelson")?.s, s);
  order(g, 0, { ...post, captain: null });
  order(g, 0, { ...post, id: other.id, serial: other.members[0].serial });
  assert.equal(posting(g, 0, "nelson")?.s, other);
  assert.equal(s.members[0].captain, undefined);
  order(g, 0, { type: "end" });
  assert.throws(() =>
    order(g, 0, { type: "renameFleet", id, name: "Too late" }),
  );
});

test("renaming a ship follows its serial alongside its captain through splits, merges and saves", () => {
  const g = create(3, [0, 1]);
  const s = g.ships[0],
    id = s.id,
    h = s.members[2],
    serial = h.serial;
  order(g, 0, { type: "renameFleet", id, name: "  Channel   Fleet  " });
  order(g, 0, { type: "renameShip", id, serial, name: "King’s Falcon" });
  order(g, 0, { type: "captain", id, serial, captain: "cook" });
  assert.equal(s.name, "Channel Fleet");
  assert.equal(s.members[0].name, undefined);
  assert.equal(h.name, "King’s Falcon");
  order(g, 0, { type: "sail", id, target: cell(14, 14) });
  order(g, 0, { type: "detach", id, target: 2 });
  const split = g.ships.at(-1)!;
  assert.equal(posting(g, 0, "cook")?.s, split);
  order(g, 0, { type: "merge", id, target: split.id });
  const restored: Game = JSON.parse(JSON.stringify(g));
  upgradeSave(restored);
  assert.deepEqual(posting(restored, 0, "cook")?.h, h);
  assert.equal(restored.ships[0].name, "Channel Fleet");
  order(restored, 0, { type: "renameShip", id, serial, name: "" });
  assert.equal(restored.ships[0].members[2].name, undefined);
});

test("all six officers affect real ship performance independently of tech", () => {
  assert.equal(roster.length, 6);
  const h = hull("brig"),
    base = hull("brig");
  h.captain = "nelson";
  assert.equal(power(h) - power(base), 5);
  assert.equal(reloadTime(h), 7.8);
  h.captain = "cook";
  assert.equal(sightRange(h) - sightRange(base), 2);
  assert.equal(reach(h) - reach(base), 20);
  h.captain = "collingwood";
  assert.equal(reach(h) - reach(base), 30);
  assert.equal(reloadTime(h), 7.4);
  h.captain = "cochrane";
  assert.ok(turnRate(h) > turnRate(base));
  assert.equal(campaignSpeed(h) - campaignSpeed(base), 1);
  h.captain = "pellew";
  assert.equal(battleRepair(h), 42);
  h.captain = "bligh";
  assert.equal(consumption(h), 2);
  assert.equal(sightRange(h), 4);
  assert.equal(consumption({ ...h, kind: "scout" }), 1);
});

test("battle orders, public sightings and reports use the correct officer and name", () => {
  const g = create(8, [0, 1]);
  const s = g.ships[0],
    enemy = g.ships[4],
    serial = s.members[0].serial,
    id = s.id;
  order(g, 0, { type: "renameShip", id, serial, name: "Vanguard" });
  order(g, 0, { type: "captain", id, serial, captain: "nelson" });
  order(g, 0, { type: "attack", id, target: enemy.id });
  order(g, 0, { type: "manual" });
  const arena = g.duel!.live!;
  assert.equal(arena.units[0].name, "Vanguard");
  assert.equal(power(arena.units[0]), power(s.members[0]));
  assert.equal(arena.units[1].captain, undefined);
  assert.equal(
    perspective(g, 1).ships.find((v) => v.id === id)?.members[0].captain,
    "nelson",
  );
  for (const unit of arena.units) if (unit.side === 1) unit.hp = 0;
  tick(g, 0.05);
  assert.equal(g.reports![0].sides[0].ships[0].name, "Vanguard");
  assert.equal(g.reports![0].sides[0].ships[0].captain, "nelson");
  assert.equal(posting(g, 0, "nelson")?.h.serial, serial);
});
