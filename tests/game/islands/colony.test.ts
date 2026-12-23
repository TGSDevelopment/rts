import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order } from "../../../src/game/core/engine.js";
import {
  cell,
  near,
  land,
  at,
  ports,
  specs,
} from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";
import {
  captureCrew,
  income,
  level,
  repairCost,
  workCost,
  yields,
} from "../../../src/game/islands/colony.js";

test("starting bases keep the classic income and record a ledger", () => {
  const g = create(15, [0]);
  for (let i = 0; i < 4; i++) {
    const home = ports(g, i)[0];
    assert.equal(home.pop, 80);
    assert.equal(home.history!.length, 1);
    assert.equal(yields(home).gold, 24);
  }
  assert.deepEqual(income(g, 0), { gold: 24, wood: 8, food: 16 });
  assert.equal(income(g, 2).wood, 10);
});

test("improvements cost more each level and respect the port's tier", () => {
  const g = create(77, [0, 1, 2, 3]),
    s = g.ships[1],
    p = cell(18, 16);
  order(g, 0, { type: "sail", id: s.id, target: p - 1 });
  order(g, 0, { type: "claim", id: s.id, target: p });
  const outpost = land(g, p)!;
  assert.equal(outpost.pop, 30);
  const gold = g.players[0].gold;
  order(g, 0, { type: "improve", id: p, work: "market" });
  assert.equal(level(outpost, "market"), 1);
  assert.equal(g.players[0].gold, gold - 90);
  assert.throws(
    () => order(g, 0, { type: "improve", id: p, work: "market" }),
    /base/,
  );
  assert.throws(() =>
    order(g, 0, { type: "improve", id: p, work: "palace" as never }),
  );
  order(g, 0, { type: "upgrade", id: p });
  assert.deepEqual(workCost(outpost, "market"), { gold: 180, wood: 50 });
  order(g, 0, { type: "improve", id: p, work: "market" });
  order(g, 0, { type: "improve", id: p, work: "market" });
  assert.throws(() => order(g, 0, { type: "improve", id: p, work: "market" }));
  assert.equal(yields(outpost).parts.gold[1][1], 18);
  const home = ports(g, 0)[0];
  g.players[0].gold = 10;
  assert.throws(
    () => order(g, 0, { type: "improve", id: home.p, work: "fort" }),
    /Insufficient/,
  );
});

test("recruiting draws settlers, taverns help and forts resist capture", () => {
  const g = create(77, [0]),
    home = ports(g, 0)[0];
  order(g, 0, { type: "recruit", id: home.p });
  assert.equal(home.pop, 60);
  assert.equal(g.players[0].crew, 120);
  assert.equal(home.training?.[0].crew, 20);
  order(g, 0, { type: "improve", id: home.p, work: "tavern" });
  order(g, 0, { type: "recruit", id: home.p });
  assert.equal(home.pop, 35);
  assert.equal(g.players[0].crew, 120);
  assert.equal(home.training?.[1].crew, 25);
  order(g, 0, { type: "recruit", id: home.p });
  assert.equal(home.pop, 10);
  assert.throws(() => order(g, 0, { type: "recruit", id: home.p }), /settlers/);
  assert.equal(captureCrew(home), 15);
  order(g, 0, { type: "improve", id: home.p, work: "fort" });
  assert.equal(captureCrew(home), 25);
});

test("turns grow the colony, mend docked hulls and log every entry", () => {
  const g = create(77, [0, 1, 2, 3]),
    home = ports(g, 0)[0];
  const end = () => {
    for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  };
  order(g, 0, { type: "improve", id: home.p, work: "drydock" });
  assert.deepEqual(repairCost(home), { gold: 32, wood: 10 });
  const ship = g.ships.find((v) => v.owner === 0)!;
  ship.p = near(home.p).find((q) => !land(g, q) && !at(g, q))!;
  ship.members[0].hp = 10;
  end();
  assert.equal(g.turn, 2);
  assert.equal(ship.members[0].hp, 22);
  assert.equal(home.history!.length, 2);
  const entry = home.history!.at(-1)!;
  assert.equal(entry.turn, 2);
  assert.equal(entry.repaired, 12);
  assert.ok(home.pop! > 80);
  // When settlers eat more than the island grows, they leave and the mood sours.
  home.stock = 0;
  home.pop = 500;
  ship.members[0].hp = specs[ship.members[0].kind].hp;
  const before = home.happy!;
  end();
  assert.equal(home.pop, 470);
  assert.equal(home.stock, 0);
  assert.ok(home.happy! < before);
});

test("rivals never receive another captain's colony ledger", () => {
  const g = create(82, [0, 1]),
    rival = ports(g, 1)[0];
  rival.works = { fort: 2, market: 3 };
  const view = perspective(g, 0);
  const own = view.ports.find((o) => o.owner === 0)!;
  assert.ok(own.history && own.pop);
  for (const o of view.ports.filter((o) => o.owner !== 0)) {
    assert.equal(o.pop, undefined);
    assert.equal(o.history, undefined);
    assert.equal(o.happy, undefined);
    assert.equal(o.works?.market, undefined);
  }
  // Even a port in plain sight shows only its walls.
  const ship = g.ships.find((v) => v.owner === 0)!;
  ship.p = near(rival.p).find((q) => !land(g, q))!;
  const seen = perspective(g, 0).ports.find((o) => o.p === rival.p)!;
  assert.deepEqual(seen.works, { fort: 2 });
  assert.equal(seen.pop, undefined);
});
