import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order, upgradeSave } from "../../../src/game/core/engine.js";
import {
  type Game,
  cell,
  launch,
  paths,
  stats,
  dist,
  rough,
} from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";
import {
  forecast,
  nextEye,
  incoming,
  course,
  warning,
  stormRisk,
  weatherDamage,
} from "../../../src/game/environment/weather.js";

function waters() {
  const g = create(39, [0, 1, 2, 3]);
  g.ships = [];
  g.ports = g.ports.filter((o) => o.level);
  const p = cell(30, 25);
  const s = launch(g, 0, p, "scout");
  g.storms = [{ p, radius: 6, starts: 1, ends: 3 }];
  return { g, s, p };
}
function finish(g: Game) {
  for (let j = 0; j < 4; j++) order(g, j, { type: "end" });
}
test("forecasts are reproducible, precede active weather by one turn and expire", () => {
  const g = create(27, [0, 1, 2, 3]),
    storm = g.storms![0];
  assert.equal(storm.starts, 2);
  assert.equal(rough(g, storm.p), false);
  assert.deepEqual(g.storms, create(27, []).storms);
  assert.notDeepEqual(g.storms, create(29, []).storms);
  assert.deepEqual(perspective(g, 1).storms, [storm]);
  const copy: Game = JSON.parse(JSON.stringify(g));
  upgradeSave(copy);
  finish(g);
  finish(copy);
  assert.ok(rough(g, storm.p));
  assert.deepEqual(g.storms, copy.storms);
  for (let i = 0; i < 3; i++) finish(g);
  assert.ok(!g.storms!.some((b) => b.starts === storm.starts));
  delete copy.storms;
  upgradeSave(copy);
  forecast(copy);
  assert.ok(Array.isArray(copy.storms));
});

test("moving fronts warn before arrival and affect the new footprint only after turn end", () => {
  const { g, p, s } = waters();
  const b = { p, starts: 1, ends: 3, radius: 2, track: [p, p + 2, p + 4] };
  g.storms = [b];
  s.p = p + 4;
  forecast(g);
  assert.equal(nextEye(g, b), p + 2);
  assert.equal(incoming(g, s.p), b);
  assert.match(warning(g, s), /next turn/);
  assert.ok(perspective(g, 0).log.some((l) => l.includes("Storm next turn")));
  assert.ok(!rough(g, s.p));
  assert.ok(rough(g, p - 2));
  finish(g);
  assert.equal(b.p, p + 2);
  assert.ok(rough(g, s.p));
  assert.ok(!rough(g, p - 2));
  assert.equal(s.members[0].service?.stormTurns, undefined);
  assert.match(course(g, b), /E to/);
  finish(g);
  assert.equal(s.members[0].service?.stormTurns, 1);
  assert.equal(b.p, p + 4);
  assert.equal(nextEye(g, b), undefined);
  assert.match(course(g, b), /Clears/);
  finish(g);
  assert.ok(!g.storms.includes(b));
});
test("seeded stationary and travelling storms honor their forecasts without collisions or wrapping", () => {
  const g = create(82, [0], { weather: "severe" });
  let fixed = 0,
    moved = 0;
  for (let turn = 2; turn <= 100; turn++) {
    const prior = g.storms!.map((b) => ({ b, p: b.p, next: nextEye(g, b) }));
    g.turn = turn;
    forecast(g);
    for (const { b, p, next } of prior) {
      if (next === undefined) continue;
      assert.equal(b.p, next);
      if (b.track && b.starts < turn) {
        assert.equal(dist(p, next), 2);
        moved++;
      } else {
        if (!b.track && turn < b.ends) assert.match(course(g, b), /Stationary/);
        assert.equal(p, next);
        fixed++;
      }
    }
    for (const b of g.storms!)
      for (const c of g.storms!)
        if (b !== c) assert.ok(dist(b.p, c.p) > b.radius + c.radius);
  }
  assert.ok(fixed > 0 && moved > 0);
});

test("a storm slows sailing and attacks while provisioning still counts actual hexes", () => {
  const { g, s, p } = waters();
  const view = perspective(g, 0);
  assert.equal(s.mp, 7);
  assert.equal(paths(view, view.ships[0]).get(p + 4)?.length, 4);
  assert.ok(!paths(g, s).has(p + 5));
  assert.throws(() => order(g, 0, { type: "sail", id: s.id, target: p + 5 }));
  const foe = launch(g, 1, p + 5, "brig");
  assert.throws(() =>
    order(g, 0, { type: "attack", id: s.id, target: foe.id }),
  );
  order(g, 0, { type: "sail", id: s.id, target: p + 2 });
  assert.equal(s.mp, 3);
  order(g, 0, { type: "sail", id: s.id, target: p + 4 });
  assert.equal(s.mp, 0);
  assert.equal(s.food, stats(s).cap - 4);
  const slow = launch(g, 0, p - 3, "brig", "Escort", [
    "brig",
    "brig",
    "brig",
    "brig",
  ]);
  assert.equal(slow.mp, 1);
  order(g, 0, { type: "sail", id: slow.id, target: slow.p + 1 });
  assert.equal(slow.mp, 0);
});
test("active weather slows automated traffic and damage is private and tracked by hull", () => {
  const { g, s, p } = waters();
  g.ports[0].p = p - 1;
  const post = { ...g.ports[0], p: p + 9, level: 1 as const };
  g.ports.push(post);
  const trader = launch(g, 0, p - 2, "trade");
  order(g, 0, { type: "route", id: trader.id, target: post.p });
  finish(g);
  assert.equal(trader.steps, 3);
  assert.equal(trader.members[0].service?.stormTurns, 1);
  assert.equal(s.members[0].service?.stormTurns, 1);
  assert.equal(
    perspective(g, 1).log.some((line) => line.includes("Storm damage")),
    false,
  );
});
test("each hull rolls separately, shelter and Pellew reduce risk, and damage cannot sink ships", () => {
  const { g, p } = waters();
  const s = launch(g, 0, p + 1, "brig", "West", [
    "brig",
    "brig",
    "brig",
    "brig",
  ]);
  const h = s.members[0];
  assert.equal(stormRisk(g, s.p, h), 40);
  g.ports[0].p = p + 2;
  assert.equal(stormRisk(g, s.p, h), 10);
  g.ports[0].level = 1;
  assert.equal(stormRisk(g, s.p, h), 10);
  h.captain = "pellew";
  assert.equal(stormRisk(g, s.p, h), 5);
  g.ports[0].level = 0;
  assert.equal(stormRisk(g, s.p, h), 20);
  const replay: Game = JSON.parse(JSON.stringify(g));
  weatherDamage(g);
  weatherDamage(replay);
  assert.deepEqual(g.ships, replay.ships);
  for (let t = 2; t <= 50; t++) {
    g.turn = t;
    g.storms![0].ends = t;
    weatherDamage(g);
    for (const hull of s.members) {
      assert.ok(hull.hp >= 1);
      assert.equal(hull.service?.stormTurns, t);
      assert.equal(hull.service?.stormLoss ?? 0, 100 - hull.hp);
    }
  }
  assert.ok(s.members.some((m) => m.hp === 1));
  assert.ok(
    perspective(g, 0).log.some((line) => line.includes("Storm damage")),
  );
  assert.ok(
    perspective(g, 1).log.every((line) => !line.includes("Storm damage")),
  );
  assert.ok(dist(g.ports[0].p, s.p) === 1);
});
