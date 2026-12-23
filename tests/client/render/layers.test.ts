import { test } from "node:test";
import assert from "node:assert/strict";
import { create } from "../../../src/game/core/engine.js";
import { perspective } from "../../../src/game/core/sight.js";
import {
  cell,
  fleet,
  launch,
  ports,
  stats,
} from "../../../src/game/core/world.js";
import { income, yields } from "../../../src/game/islands/colony.js";
import {
  accord,
  layerMark,
  trackAhead,
} from "../../../src/client/render/layers.js";

test("diplomacy distinguishes proposals, active terms and expired pacts", () => {
  const g = create(3, [0, 1]);
  const ship = fleet(g, 1)[0];
  const pact = {
    from: 1,
    to: 0,
    until: g.turn + 3,
    trade: true,
    pending: true,
  };
  g.pacts = [pact];
  const mark = () => layerMark("pactLayer", g, 0, ship);
  assert.match(mark()!.label, /Rival/);
  assert.match(accord(g, 0), /offer/);
  assert.equal(accord(g, 2), "No pact");
  pact.pending = false;
  assert.equal(mark()!.label, "Pact 3t");
  assert.equal(accord(g, 0), "British pact 3t");
  pact.trade = false;
  assert.equal(mark()!.label, "Truce 3t");
  g.turn = pact.until;
  assert.match(mark()!.label, /Rival/);
  assert.equal(accord(g, 0), "No pact");
});

test("output follows port income including upkeep and siege withholding", () => {
  const g = create(3, [0]);
  const o = ports(g, 0)[0];
  const mark = () => layerMark("outputLayer", g, 0, o)!;
  const y = income(g, 0);
  assert.equal(mark().label, [y.gold, y.wood, y.food].join(" · "));
  o.siege = {
    attacker: 1,
    fleet: 8,
    progress: 1,
    goal: 3,
    rallied: false,
    assault: false,
    gold: 0,
    wood: 0,
  };
  const production = yields(o);
  assert.equal(
    mark().label,
    "0 · 0 · " + (production.food - production.upkeep),
  );
  assert.equal(layerMark("supplyLayer", g, 0, o)?.label, "×");
  assert.equal(layerMark("outputLayer", g, 1, o), undefined);
});

test("power reads observed fleet hulls and batteries and skips old sightings", () => {
  const g = create(3, [0]);
  const ship = fleet(g, 0)[0],
    port = ports(g, 1)[0];
  ship.p = port.p - 1;
  const view = perspective(g, 0);
  const seen = ports(view, 1)[0];
  assert.ok(seen);
  assert.match(layerMark("powerLayer", view, 0, seen)!.label, /^B /);
  assert.equal(layerMark("outputLayer", view, 0, seen), undefined);
  assert.equal(layerMark("supplyLayer", view, 0, seen), undefined);
  const target = fleet(view, 1)[0];
  assert.equal(
    layerMark("powerLayer", view, 0, target)?.label,
    String(stats(target).power),
  );
  g.ships = g.ships.filter((v) => v.owner !== 0);
  const memory = perspective(g, 0);
  const stale = ports(memory, 1)[0];
  assert.ok(stale.seen);
  assert.equal(layerMark("powerLayer", memory, 0, stale), undefined);
  assert.equal(layerMark("pactLayer", memory, 0, stale), undefined);
});

test("weather tracks show future turns and distinguish incoming and current risk", () => {
  const g = create(3, [0]);
  g.ports = [];
  const ship = launch(g, 0, cell(35, 25), "scout");
  const track = [cell(30, 25), cell(32, 25), cell(34, 25)];
  const storm = { p: track[0], radius: 4, starts: 2, ends: 4, track };
  g.storms = [storm];
  assert.deepEqual(trackAhead(storm, 1), [
    { p: track[1], turn: 3 },
    { p: track[2], turn: 4 },
  ]);
  assert.deepEqual(trackAhead(storm, 3), [{ p: track[2], turn: 4 }]);
  assert.deepEqual(trackAhead(storm, 4), []);
  assert.deepEqual(trackAhead({ ...storm, track: undefined }, 2), []);
  const mark = () => layerMark("weatherLayer", g, 0, ship);
  assert.equal(mark(), undefined);
  g.turn = 2;
  assert.equal(mark()?.label, "Next 40%");
  g.turn = 3;
  storm.p = track[1];
  assert.equal(mark()?.label, "Now 40%");
  assert.equal(layerMark("weatherLayer", g, 1, ship), undefined);
});
