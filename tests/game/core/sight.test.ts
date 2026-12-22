import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order } from "../../../src/game/core/engine.js";
import {
  cell,
  dist,
  land,
  vessel,
  paths,
} from "../../../src/game/core/world.js";
import { perspective, visible } from "../../../src/game/core/sight.js";

test("separate charts mask hidden positions, private data and orders", () => {
  const g = create(82, [0, 1, 2]);
  const a = perspective(g, 0);
  assert.equal(a.seed, 0);
  assert.equal(a.charts, undefined);
  assert.ok(a.ports.length < g.ports.length);
  assert.ok(
    a.ships.every((s) => s.owner === 0 || a.sight!.clear.includes(s.p)),
  );
  const remote = g.ships.find(
    (v) => v.owner === 1 && !a.sight!.clear.includes(v.p),
  )!;
  assert.ok(!vessel(a, remote.id));
  assert.throws(() =>
    order(g, 0, { type: "attack", id: 1, target: remote.id }),
  );
  const enemy = g.ships[4];
  enemy.route = { from: 11, to: 25, cargo: 20 };
  enemy.trail = [cell(65, 28), enemy.p];
  const contact = vessel(perspective(g, 0), enemy.id)!;
  assert.equal(contact.route, undefined);
  assert.equal(contact.trail.length, 1);
  assert.equal(contact.food, 1);
  assert.equal(a.players[1].gold, 0);
  assert.equal(a.players[0].gold, g.players[0].gold);
});
test("scouting, exploration memory, changing ownership and save round-trip", () => {
  const g = create(9, [0, 1]);
  g.ships = g.ships.slice(0, 2);
  const scout = g.ships[1],
    o = g.ports[2];
  g.ships = [scout];
  for (const p of g.ports) if (p.owner === 0) p.owner = -1;
  assert.ok([...visible(g, 0)].every((p) => dist(scout.p, p) <= 5));
  const first = perspective(g, 0);
  assert.ok(first.sight!.clear.some((p) => dist(scout.p, p) === 5));
  assert.ok(land(first, o.p));
  assert.equal(land(first, o.p)!.seen, undefined);
  const hidden = cell(60, 24);
  assert.ok(!paths(first, scout).has(hidden));
  scout.p = hidden;
  g.turn = 2;
  o.owner = 1;
  o.level = 2;
  const restored = JSON.parse(JSON.stringify(g));
  const out = perspective(restored, 0);
  assert.ok(out.sight!.known.includes(o.p));
  assert.ok(!out.sight!.clear.includes(o.p));
  assert.equal(land(out, o.p)!.seen, 1);
  assert.equal(land(out, o.p)!.owner, -1);
  scout.p = o.p + 1;
  assert.equal(land(perspective(g, 0), o.p)!.owner, 1);
});
test("private battle decisions, events and live ships stay with combatants", () => {
  const g = create(36, [0, 1, 2]);
  order(g, 0, { type: "attack", id: 1, target: 5 });
  order(g, 1, { type: "manual" });
  assert.ok(perspective(g, 0).duel?.live);
  const outsider = perspective(g, 2);
  assert.equal(outsider.paused, true);
  assert.equal(outsider.duel, undefined);
  assert.deepEqual(outsider.queue, []);
  assert.deepEqual(outsider.log, []);
});
test("a lost remote port cannot remain in a former owner's fleet ledger", () => {
  const g = create(7, [0, 1, 2, 3]);
  const port = g.ports[0];
  perspective(g, 0);
  g.ships = g.ships.filter((v) => v.owner !== 0);
  const attacker = g.ships.find((v) => v.owner === 1)!;
  attacker.p = port.p + 1;
  order(g, 1, { type: "claim", id: attacker.id, target: port.p });
  for (let turn = 0; turn < 3; turn++)
    for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(land(perspective(g, 0), port.p)?.owner, 1);
});
