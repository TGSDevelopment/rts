import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  order,
  tick,
  upgradeSave,
} from "../../../src/game/core/engine.js";
import {
  type Tech,
  shipRank,
  trees,
  unavailable,
  blockedBy,
  fittings,
  battleRepair,
  requirement,
} from "../../../src/game/fleet/refit.js";
import {
  hull,
  type Kind,
  cell,
  stats,
  ports,
  maxHull,
  reach,
  volley,
  reloadTime,
  turnRate,
  sailingSpeed,
  odds,
} from "../../../src/game/core/world.js";
import { radius, perspective } from "../../../src/game/core/sight.js";

function docked() {
  const g = create(64, [0, 1, 2, 3]),
    s = g.ships[0],
    p = g.players[0],
    home = ports(g, 0)[0];
  Object.assign(p, { gold: 5000, wood: 2000 });
  order(g, 0, { type: "sail", id: s.id, target: cell(14, 14) });
  const install = (tech: Tech, target = 0) =>
    order(g, 0, {
      type: "refit",
      id: s.id,
      target,
      serial: s.members[target]?.serial,
      tech,
    });
  return { g, s, p, home, install };
}
test("every design has reachable fittings, real effects, and permanent forks", () => {
  const { home } = docked();
  const counts = {
    scout: 10,
    supply: 15,
    trade: 15,
    brig: 20,
    frigate: 30,
    line: 40,
  };
  for (const kind of Object.keys(counts) as Kind[]) {
    const keys = trees[kind].flatMap((f) => f.keys);
    assert.equal(new Set(keys).size, counts[kind]);
    for (const key of keys) {
      const h = hull(kind);
      h.xp = 120;
      const fit = (t: Tech) => {
        const rule = requirement(kind, t)!;
        if (rule.parent) fit(rule.parent);
        assert.equal(unavailable(h, t, home), "", kind + " " + t);
        (h.tech ??= []).push(t);
        if (rule.alternative) assert.equal(blockedBy(h, rule.alternative), t);
      };
      fit(key);
      assert.ok(fittings[key].value);
    }
  }
});
test("the upper deck choice closes the opposite school, even at maximum XP", () => {
  const { s, install } = docked();
  const h = (s.members[0] = {
    ...hull("line"),
    serial: s.members[0].serial,
    xp: 40,
  });
  for (const t of ["canvas", "topsails", "royals"] as const) install(t);
  assert.throws(() => install("flagship"), /50 XP/);
  h.xp = 120;
  for (const t of [
    "gunDeck",
    "carronades",
    "citadel",
    "knees",
    "belt",
  ] as const)
    assert.throws(() => install(t), /Other path/);
  assert.throws(() => install("boarding"), /Wrong ship/);
  install("flagship");
  install("lighter");
  install("clipper");
  assert.equal(stats({ members: [h] }).speed, 6);
  assert.equal(h.xp, 120);
});
test("validate cost, branch exclusivity, base tier and identity before spending", () => {
  const { g, s, p, home, install } = docked(),
    h = s.members[0];
  const fail = (t: Tech) => {
    const old = { ...p },
      rank = shipRank(h);
    assert.throws(() => install(t));
    assert.deepEqual(p, old);
    assert.equal(shipRank(h), rank);
  };
  fail("shot");
  fail("toString" as Tech);
  assert.throws(() =>
    order(g, 0, {
      type: "refit",
      id: s.id,
      target: 1,
      serial: h.serial,
      tech: "frames",
    }),
  );
  assert.throws(() =>
    order(g, 1, {
      type: "refit",
      id: s.id,
      target: 0,
      serial: h.serial,
      tech: "frames",
    }),
  );
  install("carriages");
  assert.equal(p.gold, 4945);
  assert.equal(p.wood, 1985);
  assert.equal(shipRank(h), 2);
  assert.equal(shipRank(s.members[1]), 1);
  fail("carriages");
  fail("optics");
  h.xp = 30;
  install("optics");
  assert.equal(h.xp, 30);
  fail("shot");
  fail("ordnance");
  home.level = 1;
  fail("drill");
  home.level = 2;
  install("drill");
  assert.equal(reach(h), 350);
  assert.equal(reloadTime(h), 7.4);
  p.wood = 0;
  fail("frames");
  p.wood = 200;
  s.escort = 10;
  fail("frames");
  delete s.escort;
  s.p = cell(16, 14);
  fail("frames");
  s.p = cell(14, 14);
  order(g, 0, { type: "end" });
  fail("frames");
});
test("all 20 brigantine upgrades are reachable, one permanent specialization per branch", () => {
  const found = new Set<Tech>();
  for (const row of [1, 2]) {
    const { s, install } = docked(),
      h = s.members[0],
      other = s.members[1];
    const before = stats(s);
    h.xp = 30;
    for (const { keys } of trees.brig) {
      for (const t of [keys[0], keys[row], keys[row + 2]]) {
        install(t);
        found.add(t);
      }
    }
    assert.equal(shipRank(h), 13);
    assert.equal(shipRank(other), 1);
    assert.equal(stats(s).cap, before.cap + (row === 1 ? 105 : 20));
    assert.ok(sailingSpeed(h) > sailingSpeed(other));
    assert.equal(maxHull(h), row === 1 ? 162 : 112);
    assert.equal(radius(s), 5);
    if (row === 2) {
      assert.ok(turnRate(h) > turnRate(other));
      assert.equal(battleRepair(h), 55);
    } else assert.ok(volley(h) > volley(other));
  }
  assert.equal(found.size, 20);
});
test("refits preserve damage, movement, provisions and service across splits, merges and saves", () => {
  const { g, s, install } = docked(),
    h = s.members[2];
  // Retain hull and cargo refits from an earlier campaign.
  h.tech = ["frames", "caulking", "barrels"];
  h.hp = maxHull(h);
  upgradeSave(g);
  const startFood = s.food,
    mp = s.mp;
  h.hp -= 32;
  h.xp = 30;
  assert.throws(() => install("carriages", 2));
  for (const t of ["lead", "compass", "lookout", "canvas", "topsails"] as const)
    install(t, 2);
  assert.equal(radius(s), 7);
  assert.equal(maxHull(h) - h.hp, 32);
  assert.equal(s.mp, mp);
  assert.equal(s.food, startFood);
  order(g, 0, { type: "detach", id: s.id, target: 2 });
  const a = g.ships.at(-1)!;
  assert.equal(a.members[0], h);
  assert.equal(a.food, Math.round((startFood * 80) / 200));
  assert.equal(a.food + s.food, startFood);
  assert.equal(a.mp, mp);
  assert.equal(stats(a).speed, 8);
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(a.mp, 8);
  assert.equal(maxHull(h) - h.hp, 22);
  assert.equal(a.history?.length, 1);
  assert.equal(a.history?.[0].cap, 80);
  order(g, 0, { type: "merge", id: s.id, target: a.id });
  assert.equal(s.members[2], h);
  assert.equal(h.service!.sailed, 2);
  const copy = JSON.parse(JSON.stringify(g));
  upgradeSave(copy);
  assert.deepEqual(copy.ships[0].members, s.members);
  order(g, 0, { type: "repair", id: s.id, target: ports(g, 0)[0].p });
  assert.equal(h.hp, maxHull(h));
  const rival = g.ships.find((v) => v.owner === 1)!;
  rival.p = s.p + 1;
  const contact = perspective(g, 1).ships.find((v) => v.id === s.id)!;
  assert.equal(contact.history, undefined);
  assert.equal(contact.members[2].service, undefined);
  assert.equal(shipRank(contact.members[2]), 9);
});
test("fitted guns affect quick odds and actual live damage, and service counts hits once", () => {
  const { g, s, install } = docked(),
    enemy = g.ships[4];
  s.members[0].xp = 30;
  const chance = odds(s, enemy);
  install("carriages");
  install("shot");
  install("ordnance");
  assert.ok(odds(s, enemy) > chance);
  enemy.p = s.p + 1;
  order(g, 0, { type: "attack", id: s.id, target: enemy.id });
  order(g, 0, { type: "manual" });
  const b = g.duel!.live!,
    unit = b.units[0],
    target = b.units[3];
  unit.reload = 0;
  unit.heading = Math.PI / 2;
  target.heading = Math.PI / 2;
  target.x = unit.x + 180;
  target.y = unit.y;
  tick(g, 0.05);
  assert.equal(b.shots[0].damage, volley(s.members[0]));
  for (let n = 0; n < 15; n++) tick(g, 0.05);
  for (const u of b.units) if (u.side === 1) u.hp = 0;
  tick(g, 0.05);
  const service = s.members[0].service!;
  assert.equal(service.shots, 1);
  assert.equal(service.hits, 1);
  assert.equal(service.damage, 26);
  assert.equal(service.wins, 1);
  assert.equal(shipRank(s.members[0]), 4);
  assert.equal(s.members[0].xp, 70);
});
