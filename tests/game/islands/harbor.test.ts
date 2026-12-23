import { test } from "node:test";
import assert from "node:assert/strict";
import { produce } from "../../../src/game/islands/production.js";
import { create, order } from "../../../src/game/core/engine.js";
import {
  buildCost,
  canBuild,
  rank,
  portSight,
} from "../../../src/game/islands/colony.js";
import { perspective, visible } from "../../../src/game/core/sight.js";
import {
  cell,
  land,
  ports,
  stats,
  near,
  at,
  vessel,
  type Kind,
  type Work,
} from "../../../src/game/core/world.js";

test("port development unlocks the same designs for launches and docked fleets", () => {
  const g = create(77, [0]),
    s = g.ships[1],
    p = cell(18, 16);
  order(g, 0, { type: "sail", id: s.id, target: p - 1 });
  order(g, 0, { type: "claim", id: s.id, target: p });
  const o = land(g, p)!;
  const improve = (work: Work) => order(g, 0, { type: "improve", id: p, work });
  const commission = (kind: Kind) =>
    order(g, 0, { type: "commission", id: s.id, kind });
  assert.equal(rank(o), 1);
  assert.throws(() => commission("brig"));
  improve("market");
  improve("tavern");
  assert.equal(rank(o), 2);
  assert.ok(canBuild(o, "brig"));
  commission("brig");
  assert.throws(() => commission("frigate"));
  order(g, 0, { type: "upgrade", id: p });
  assert.equal(rank(o), 3);
  assert.ok(canBuild(o, "frigate"));
  assert.throws(() => commission("line"));
  assert.throws(() => order(g, 0, { type: "build", id: p, kind: "line" }));
  improve("sawmill");
  improve("plantation");
  assert.equal(rank(o), 4);
  Object.assign(g.players[0], { gold: 500, wood: 150, crew: 85 });
  commission("line");
  assert.equal(o.yard?.length, 2);
  g.players[0].crew += 30;
  for (let n = 0; n < 40 && o.yard?.length; n++) produce(g, o, () => {});
  assert.equal(s.members.at(-1)?.kind, "line");
  assert.equal(stats(s).speed, 2);
  assert.equal(g.players[0].crew, 0);
});

test("staged ships launch together, charging every hull once and enforcing the movement floor", () => {
  const g = create(92, [1]),
    o = ports(g, 1)[0],
    p = g.players[1],
    n = g.ships.length;
  o.works = { drydock: 3, tavern: 1 };
  const escorts: Kind[] = ["scout", "brig", "trade", "supply"];
  const cost = buildCost(1, ["line", ...escorts]);
  assert.deepEqual(cost, { gold: 800, wood: 217, crew: 161 });
  Object.assign(p, cost);
  order(g, 1, { type: "build", id: o.p, kind: "line", escorts });
  assert.equal(g.ships.length, n);
  assert.deepEqual([p.gold, p.wood, p.crew], [0, 0, 161]);
  for (let t = 0; t < 20 && o.yard?.length; t++) produce(g, o, () => {});
  assert.equal(g.ships.length, n + 1);
  const ship = g.ships.at(-1)!;
  assert.deepEqual(
    ship.members.map((h) => h.kind),
    ["line", ...escorts],
  );
  assert.equal(ship.mp, 1);
  assert.equal(ship.food, 450);
  assert.deepEqual([p.gold, p.wood, p.crew], [0, 0, 0]);
});
test("invalid builds never take payment and completed hulls wait for a berth", () => {
  const g = create(44, [0]),
    o = ports(g, 0)[0],
    p = g.players[0];
  const fail = (escorts: Kind[]) => {
    const before = { ...p },
      n = g.ships.length;
    assert.throws(() =>
      order(g, 0, { type: "build", id: o.p, kind: "scout", escorts }),
    );
    assert.deepEqual(p, before);
    assert.equal(g.ships.length, n);
  };
  fail(["line"]);
  fail(["toString" as Kind]);
  fail("brig" as never);
  fail(Array(5).fill("scout"));
  p.gold = 100;
  fail(["frigate", "frigate"]);
  for (const q of near(o.p))
    if (!land(g, q) && !at(g, q))
      g.ships.find((v) => !near(o.p).includes(v.p))!.p = q;
  const n = g.ships.length;
  order(g, 0, { type: "build", id: o.p, kind: "scout" });
  for (let turn = 0; turn < 4; turn++) produce(g, o, () => {});
  assert.equal(o.yard?.[0].progress, 16);
  assert.equal(g.ships.length, n);
  const alongside = g.ships.find((v) => near(o.p).includes(v.p))!;
  g.ships = g.ships.filter((v) => v !== alongside);
  produce(g, o, () => {});
  assert.equal(o.yard?.length, 0);
  assert.equal(g.ships.length, n);
});
test("lighthouses extend sight while rival charts remember only the level and fort", () => {
  const g = create(52, [0, 1]),
    o = ports(g, 0)[0],
    rival = g.ships.find((v) => v.owner === 1)!;
  g.ships = [rival];
  rival.p = o.p - 5;
  assert.equal(visible(g, 0).has(rival.p), false);
  order(g, 0, { type: "improve", id: o.p, work: "lighthouse" });
  assert.equal(portSight(o), 5);
  assert.ok(vessel(perspective(g, 0), rival.id));
  rival.p = o.p - 1;
  o.works = { fort: 1, lighthouse: 1, tavern: 2 };
  const report = land(perspective(g, 1), o.p)!;
  assert.equal(rank(report), 4);
  assert.deepEqual(report.works, { fort: 1 });
  rival.p = ports(g, 1)[0].p + 1;
  o.works = {};
  const memory = land(perspective(g, 1), o.p)!;
  assert.equal(rank(memory), 4);
  assert.equal(memory.seen, g.turn);
  assert.equal(rank(o), 3);
});
