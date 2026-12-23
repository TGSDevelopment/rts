import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  order,
  tick,
  upgradeSave,
} from "../../../src/game/core/engine.js";
import { battery, tradeGold } from "../../../src/game/islands/strategy.js";
import {
  captureCrew,
  portSight,
  dockRepair,
  yields,
  rank,
} from "../../../src/game/islands/colony.js";
import { perspective, radius } from "../../../src/game/core/sight.js";
import {
  cell,
  near,
  stats,
  odds,
  type Game,
} from "../../../src/game/core/world.js";

const game = () => create(8, [0, 1, 2, 3]);
function end(g: Game) {
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
}

test("new island sites keep their sight, fishing, salt and repair advantages after settlement", () => {
  const g = game();
  const o = g.ports[0];
  const base = yields(o);
  for (const key of ["spires", "lagoon", "mangrove", "salt"])
    assert.ok(g.ports.some((p) => p.site === key));
  o.site = "spires";
  assert.equal(portSight(o), 6);
  o.site = "salt";
  assert.equal(yields(o).gold, base.gold + 8);
  assert.equal(yields(o).food, base.food + 6);
  o.site = "mangrove";
  assert.equal(yields(o).wood, base.wood + 3);
  assert.equal(yields(o).food, base.food + 6);
  o.site = "lagoon";
  assert.equal(dockRepair(o), 10);
  const h = g.ships[3].members[0];
  h.hp = 10;
  g.storms = [];
  end(g);
  assert.equal(h.hp, 20);
});

test("new shores have distinct yields and a weaker, upgradeable garrison", () => {
  const g = game(),
    base = g.ports[0],
    out = g.ports[1];
  out.owner = 0;
  out.level = 1;
  upgradeSave(g);
  assert.equal(out.site, "orchard");
  assert.ok(yields(out).food > yields({ ...out, site: "cove" }).food);
  assert.ok(battery(out, 1).damage < battery(base, 1).damage);
  const build = { type: "defense", id: out.p, coast: "guns" } as const;
  assert.throws(() => order(g, 1, build));
  assert.throws(() =>
    order(g, 0, { ...build, coast: "constructor" as "guns" }),
  );
  order(g, 0, build);
  order(g, 0, build);
  assert.equal(rank(out), 2);
  assert.equal(battery(out, 1).range, 2);
  const wallet = { ...g.players[0] };
  assert.throws(() => order(g, 0, build));
  assert.deepEqual(g.players[0], wallet);
  order(g, 0, { ...build, coast: "chains" });
  order(g, 0, { ...build, coast: "signal" });
  assert.equal(captureCrew(out), 20);
  assert.equal(portSight(out), 4);
  g.players[0].wood = 500;
  order(g, 0, { type: "upgrade", id: out.p });
  order(g, 0, build);
  assert.equal(battery(out, 1).damage, 36);
  assert.throws(() => order(g, 0, build));
});
test("coastal fire, boarding and temporary suppression have real costs", () => {
  const g = game(),
    s = g.ships[0],
    o = g.ports[1];
  o.owner = 1;
  o.level = 1;
  s.p = o.p + 1;
  const hp = stats(s).hp,
    food = s.food;
  const bombard = { type: "bombard", id: s.id, target: o.p };
  g.ships[4].p = o.p - 1;
  assert.throws(() => order(g, 0, bombard));
  g.ships[4].p = cell(19, 14);
  end(g);
  assert.equal(stats(s).hp, hp - 8);
  const direct = structuredClone(g);
  order(direct, 0, { ...bombard, type: "claim" });
  assert.equal(stats(direct.ships[0]).hp, hp - 16);
  order(g, 0, bombard);
  assert.equal(s.food, food - stats(s).burn);
  assert.equal(s.mp, 0);
  assert.throws(() => order(g, 0, bombard));
  end(g);
  assert.equal(stats(s).hp, hp - 8);
  assert.ok(battery(o, g.turn).silent);
  assert.ok(!battery(o, g.turn + 1).silent);
  order(g, 0, { ...bombard, type: "claim" });
  assert.equal(stats(s).hp, hp - 8);
  assert.equal(o.owner, 1);
  end(g);
  assert.equal(o.siege?.progress, 1);
  end(g);
  assert.equal(o.owner, 0);
});
test("settlement charter requires fortifying the claimed port and pays once", () => {
  const g = game(),
    s = g.ships[1],
    o = g.ports[2];
  const start = { type: "charter", id: s.id, charter: "colony" } as const;
  assert.throws(() => order(g, 0, start));
  s.p = near(g.ports[0].p)[1];
  order(g, 0, start);
  assert.throws(() => order(g, 0, start));
  s.p = o.p - 1;
  order(g, 0, { type: "claim", id: s.id, target: o.p });
  const claim = { type: "commend", id: s.id, target: 1 };
  order(g, 0, { type: "defense", id: g.ports[0].p, coast: "guns" });
  assert.throws(() => order(g, 0, claim));
  order(g, 0, { type: "defense", id: o.p, coast: "signal" });
  assert.equal(s.voyage?.count, 2);
  const resumed = JSON.parse(JSON.stringify(g));
  upgradeSave(resumed);
  order(resumed, 0, claim);
  assert.deepEqual(resumed.ships[1].honors, ["colony"]);
  assert.equal(resumed.ships[1].members[0].xp, 60);
  assert.throws(() => order(resumed, 0, claim));
  assert.throws(() => order(resumed, 0, start));
});
test("survey credits distinct islands along a leg and requires a homecoming", () => {
  const g = game(),
    s = g.ships[1],
    home = g.ports[0];
  s.p = home.p + 1;
  order(g, 0, { type: "charter", id: s.id, charter: "survey" });
  for (const o of [g.ports[1], g.ports[1], g.ports[2], g.ports[3]]) {
    s.p = o.p + 2;
    order(g, 0, { type: "sail", id: s.id, target: o.p + 1 });
  }
  assert.equal(s.voyage?.count, 3);
  const claim = { type: "commend", id: s.id, target: 0 };
  assert.throws(() => order(g, 0, claim));
  s.p = home.p + 1;
  const gold = g.players[0].gold;
  order(g, 0, claim);
  assert.equal(g.players[0].gold, gold + 240);
  assert.equal(radius(s), 6);
});
test("commerce refits reward only loaded legs", () => {
  const g = game(),
    s = g.ships[3],
    home = g.ports[0];
  const before = tradeGold(s, home.p, home.p + 2);
  s.members[0].tech = ["tally", "factor", "spices"];
  s.route = { from: home.p, to: home.p + 2, cargo: 0 };
  assert.equal(tradeGold(s, home.p, home.p + 2), before);
  s.route.cargo = 10;
  assert.equal(tradeGold(s, home.p, home.p + 2), before + 25);
});
test("loaded merchant deliveries complete a charter and improve future earnings", () => {
  const g = game(),
    s = g.ships[3],
    o = g.ports[2],
    home = g.ports[0];
  o.owner = 0;
  o.level = 1;
  o.stock = 120;
  const before = tradeGold(s, o.p, home.p);
  order(g, 0, { type: "charter", id: s.id, charter: "trade" });
  order(g, 0, { type: "route", id: s.id, target: o.p });
  for (let j = 0; j < 12 && s.voyage!.count < 3; j++) end(g);
  assert.equal(s.voyage?.count, 3);
  order(g, 0, { type: "commend", id: s.id, target: 0 });
  assert.equal(tradeGold(s, o.p, home.p), before + 20);
});
test("manual reports capture changing odds and final casualties for both participants", () => {
  const g = game(),
    s = g.ships[0],
    enemy = g.ships[4],
    initial = odds(s, enemy);
  order(g, 0, { type: "attack", id: s.id, target: enemy.id });
  order(g, 1, { type: "manual" });
  const arena = g.duel!.live!;
  arena.units[0].hp = 5;
  for (let j = 0; j < 22; j++) tick(g, 0.05);
  assert.equal(perspective(g, 1).duel?.track, undefined);
  for (const u of arena.units)
    if (u.side === 1) {
      u.hp = 0;
      u.sankAt = arena.time;
    }
  tick(g, 0.05);
  const report = g.reports![0];
  assert.equal(report.winner, 0);
  assert.deepEqual(report.track[0], [0, initial]);
  assert.ok(report.track[1][1] < initial);
  assert.equal(report.track.at(-1)![1], 100);
  assert.equal(report.sides[0].ships[0].end, 5);
  assert.equal(report.loot.xp, 40);
  assert.deepEqual(perspective(g, 0).reports, perspective(g, 1).reports);
  assert.equal(perspective(g, 2).reports?.length, 0);
  assert.ok(report.sides[1].ships.every((h) => h.lostAt !== undefined));
});
test("fast resolution records opening odds only and matches campaign damage", () => {
  const g = game(),
    s = g.ships[0],
    enemy = g.ships[4],
    initial = odds(s, enemy);
  order(g, 0, { type: "attack", id: s.id, target: enemy.id });
  for (const i of [0, 1]) order(g, i, { type: "fast" });
  const r = g.reports![0];
  assert.equal(r.manual, false);
  assert.deepEqual(r.track, [[0, initial]]);
  assert.deepEqual(
    r.sides[r.winner].ships.filter((h) => h.end).map((h) => h.end),
    [s, enemy][r.winner].members.map((h) => h.hp),
  );
  assert.equal(r.loot.xp, 20);
});
test("privateer victories survive multiple reports and award future XP", () => {
  const g = game(),
    s = g.ships[0];
  s.p = g.ports[0].p + 1;
  order(g, 0, { type: "charter", id: s.id, charter: "hunt" });
  for (let j = 0; j < 6; j++) {
    const b = g.ships.find((v) => v.owner !== 0)!;
    b.p = s.p + 1;
    s.mp = 1;
    order(g, 0, { type: "attack", id: s.id, target: b.id });
    order(g, 0, { type: "manual" });
    const arena = g.duel!.live!;
    arena.time = 0.05;
    for (const u of arena.units) if (u.side === 1) u.hp = 1;
    tick(g, 0.05);
    assert.equal(g.reports![0].seconds, 150);
    assert.ok(
      g.reports![0].sides[1].ships.every(
        (h) => h.end === 1 && h.lostAt === undefined,
      ),
    );
    assert.equal(g.reports![0].loot.xp, j < 2 ? 40 : 50);
    if (j === 1) order(g, 0, { type: "commend", id: s.id, target: 0 });
  }
  assert.deepEqual(s.honors, ["hunt"]);
  assert.equal(perspective(g, 0).reports?.length, 5);
});

test("island roles have a real tradeoff, a cost and a cooldown", () => {
  const g = game(),
    o = g.ports[0],
    initial = yields(o),
    cash = g.players[0].gold;
  const choose = (specialty: "arsenal" | "fortress", i = 0) =>
    order(g, i, { type: "specialize", id: o.p, specialty });
  assert.throws(() => choose("arsenal", 1));
  choose("arsenal");
  assert.equal(g.players[0].gold, cash - 120);
  assert.equal(yields(o).wood, initial.wood - 3);
  assert.throws(() => choose("fortress"));
  for (let n = 0; n < 8; n++) end(g);
  const before = battery(o, g.turn);
  choose("fortress");
  const after = battery(o, g.turn);
  assert.equal(after.max, before.max + 20);
  assert.equal(after.damage, before.damage + 6);
  assert.equal(o.specialty, "fortress");
});
