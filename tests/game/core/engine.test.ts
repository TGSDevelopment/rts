import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order, tick } from "../../../src/game/core/engine.js";
import {
  cell,
  near,
  dist,
  fleet,
  ports,
  guard,
  specs,
  stats,
  canMove,
  at,
} from "../../../src/game/core/world.js";
test("seeded archipelago, four protected starts, legal hex moves", () => {
  const g = create(15, [0]);
  assert.deepEqual(g, create(15, [0]));
  assert.notDeepEqual(g.ports, create(57, [0]).ports);
  assert.ok(g.ports.length > 115 && g.ports.length < 150);
  for (let i = 0; i < 4; i++) {
    assert.equal(ports(g, i)[0].level, 2);
    assert.equal(fleet(g, i).length, 5);
  }
  for (const p of [0, 1, 80, cell(8, 8), cell(9, 7), 4479])
    for (const q of near(p)) {
      assert.equal(dist(p, q), 1);
      assert.ok(near(q).includes(p));
    }
  const s = g.ships[0];
  assert.throws(() => order(g, 1, { type: "sail", id: s.id, target: s.p - 1 }));
  for (const target of [s.p + 4, ports(g, 0)[0].p, g.ships[2].p])
    assert.throws(() => order(g, 0, { type: "sail", id: s.id, target }));
  order(g, 0, { type: "sail", id: s.id, target: s.p - 1 });
  assert.equal(s.food, 173);
  assert.equal(s.mp, 2);
});
test("establish, upgrade, recruit, build and transfer provisions", () => {
  const g = create(77, [0, 1, 2, 3]),
    s = g.ships[1],
    p = cell(18, 16);
  order(g, 0, { type: "sail", id: s.id, target: p - 1 });
  order(g, 0, { type: "claim", id: s.id, target: p });
  assert.equal(ports(g, 0).length, 2);
  assert.throws(() => order(g, 0, { type: "build", id: p, kind: "frigate" }));
  order(g, 0, { type: "upgrade", id: p });
  order(g, 0, { type: "recruit", id: p });
  order(g, 0, { type: "build", id: p, kind: "frigate" });
  assert.equal(g.players[0].crew, 110);
  for (let n = 0; ports(g, 0)[1].yard?.length && n < 12; n++)
    for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(g.players[0].crew, 75);
  const ship = g.ships.at(-1)!;
  assert.equal(ship.members[0].kind, "frigate");
  ship.food = 4;
  assert.equal(canMove(ship), 0);
  const supply = g.ships[2];
  supply.p = near(ship.p).find((q) => !at(g, q) && q !== p)!;
  order(g, 0, { type: "transfer", id: supply.id, target: ship.id });
  assert.equal(ship.food, 65);
  assert.equal(supply.food, 109);
  assert.ok(
    specs.scout.cap / specs.scout.burn > specs.frigate.cap / specs.frigate.burn,
  );
});
test("trade convoy escorts, delivery and turn locking", () => {
  const g = create(154, [0, 1, 2, 3]),
    s = g.ships[3],
    e = g.ships[0],
    o = g.ports[2];
  o.owner = 0;
  o.level = 1;
  order(g, 0, { type: "route", id: s.id, target: o.p });
  e.p = s.p - 1;
  order(g, 0, { type: "escort", id: e.id, target: s.id });
  for (let turn = 0; turn < 4; turn++) {
    order(g, 0, { type: "end" });
    assert.throws(() => order(g, 0, { type: "cancel", id: e.id }));
    for (let i = 1; i <= 3; i++) order(g, i, { type: "end" });
    assert.equal(guard(g, s), e);
  }
  assert.ok(g.log.some((x) => x.includes("delivered")));
  assert.equal(g.turn, 5);
  order(g, 0, { type: "cancel", id: s.id });
  assert.equal(e.escort, undefined);
});
test("manual battle lets a defender override fast, rewards victory and rejects spectators", () => {
  const g = create(1, [0, 1, 2]),
    a = g.ships[0],
    b = g.ships[4];
  order(g, 0, { type: "attack", id: a.id, target: b.id });
  assert.equal(a.mp, 0);
  order(g, 0, { type: "fast" });
  assert.ok(g.duel);
  assert.throws(() => order(g, 2, { type: "manual" }));
  order(g, 1, { type: "manual" });
  assert.throws(() => order(g, 2, { type: "fire" }));
  assert.equal(g.duel!.live!.units.length, 6);
  assert.throws(() =>
    order(g, 0, { type: "steer", units: [3], x: 600, y: 240 }),
  );
  order(g, 0, { type: "steer", units: [0], x: 480, y: 240 });
  order(g, 0, { type: "steer", units: [0], x: 710, y: 340, append: true });
  const group = g.duel!.live!.units;
  assert.equal(group[0].course.length, 2);
  assert.equal(group[1].course.length, 0);
  group[1].hp = 0;
  group[0].hp = 75;
  for (const j of [3, 4, 5]) group[j].hp = 0;
  tick(g, 0.05);
  assert.equal(g.duel, undefined);
  assert.equal(a.members.length, 2);
  assert.equal(a.members[0].hp, 75);
  assert.equal(a.members[0].xp, 40);
  assert.equal(g.players[0].gold, 1425);
  assert.ok(!g.ships.includes(b));
});
test("AI campaigns resolve queued decisions without overlapping ships", () => {
  for (let seed = 0; seed < 12; seed++) {
    const g = create(seed, [0]);
    for (let n = 0; n < 60 && g.winner === undefined; n++) {
      if (g.duel) order(g, 0, { type: "fast" });
      else order(g, 0, { type: "end" });
      assert.equal(new Set(g.ships.map((s) => s.p)).size, g.ships.length);
      assert.ok(g.ships.every((s) => s.food >= 0 && s.mp >= 0));
    }
    assert.ok(g.turn > 4);
  }
});
test("Fleet composition requires a port and conserves hulls, stores and experience", () => {
  const g = create(3, [0, 1, 2, 3]),
    s = g.ships[0],
    o = g.ports[0],
    merchant = g.ships[3];
  const command = (type: string, target?: number) =>
    order(g, 0, { type, id: s.id, kind: "frigate", target });
  assert.throws(() => command("commission"));
  assert.throws(() => command("detach", 0));
  order(g, 0, { type: "sail", id: s.id, target: cell(14, 14) });
  assert.equal(dist(s.p, o.p), 1);
  const before = stats(s);
  command("commission");
  assert.equal(stats(s).power, before.power);
  for (let n = 0; o.yard?.length && n < 12; n++)
    for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(stats(s).speed, before.speed - 1);
  assert.equal(stats(s).power, before.power + 36);
  s.members[3].xp = 60;
  s.members[3].hp = 73;
  const stores = s.food;
  command("detach", 3);
  const newFleet = g.ships.at(-1)!;
  assert.equal(newFleet.members[0].xp, 60);
  assert.equal(newFleet.members[0].hp, 73);
  assert.equal(s.food + newFleet.food, stores);
  command("merge", newFleet.id);
  assert.equal(s.food, stores);
  command("merge", merchant.id);
  assert.equal(s.members.length, 5);
  assert.equal(stats(s).speed, 1);
  assert.throws(() => command("commission"));
});
test("orders rotate broadsides and focused volleys can finish a battle", () => {
  const g = create(991, [0]);
  order(g, 0, { type: "attack", id: 1, target: 5 });
  order(g, 0, { type: "manual" });
  const units = g.duel!.live!.units;
  order(g, 0, {
    type: "steer",
    units: [0, 1, 2],
    x: 240,
    y: 350,
    heading: Math.PI / 2,
    formation: "column",
  });
  for (let n = 0; n < 160; n++) tick(g, 0.05);
  assert.ok(
    units.slice(0, 3).every((u) => Math.abs(u.heading - Math.PI / 2) < 0.02),
  );
  let shots = 0;
  for (let n = 0; n < 2800 && g.duel; n++) {
    if (n % 40 === 0) {
      const target = units.findIndex((u) => u.side === 1 && u.hp > 0);
      order(g, 0, { type: "focus", target, units: [0, 1, 2] });
    }
    if (g.duel?.live?.shots.length) shots++;
    tick(g, 0.05);
  }
  assert.ok(shots);
  assert.equal(g.duel, undefined);
  assert.ok(
    units.filter((u) => u.hp > 0).every((u) => u.side === 0) ||
      units.filter((u) => u.hp > 0).every((u) => u.side === 1),
  );
});
test("autonomous convoys and human voyages record every sailed tile", () => {
  const g = create(82, [0, 1, 2, 3]),
    scout = g.ships[1],
    trader = g.ships[3],
    port = g.ports[2];
  const origin = scout.p,
    tradeStart = trader.p;
  order(g, 0, { type: "sail", id: scout.id, target: origin + 2 });
  assert.deepEqual(scout.trail, [origin + 1, origin + 2]);
  port.owner = 0;
  port.level = 1;
  order(g, 0, { type: "route", id: trader.id, target: port.p });
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.ok(trader.steps > 1);
  assert.equal(trader.trail.at(-1), trader.p);
  trader.trail.forEach((p, j) =>
    assert.equal(dist(p, trader.trail[j - 1] ?? tradeStart), 1),
  );
});
