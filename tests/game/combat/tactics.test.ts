import { test } from "node:test";
import assert from "node:assert/strict";
import { create } from "../../../src/game/core/engine.js";
import { deploy, command, simulate } from "../../../src/game/combat/tactics.js";
import { launch, volley, reloadTime } from "../../../src/game/core/world.js";

function duel() {
  const g = create(13, [0, 1]);
  const ships = [launch(g, 0, 0, "brig"), launch(g, 1, 1, "brig")];
  const b = deploy(ships);
  b.wind = 0;
  const [a, t] = b.units;
  t.hold = true;
  const run = (n: number) => {
    for (let i = 0; i < n; i++) simulate(b, ships, g.players, 0.05);
  };
  return { b, a, t, run, ships, g };
}
test("wind affects sailing speed and damage to sails persists until repair", () => {
  const { b, a, t, run } = duel();
  command(b, 0, { type: "steer", units: [0], x: 600, y: 360 });
  command(b, 1, { type: "steer", units: [1], x: 600, y: 360 });
  run(60);
  assert.ok(a.speed > t.speed * 2);
  command(b, 0, { type: "stop", units: [0] });
  command(b, 1, { type: "stop", units: [1] });
  run(40);
  t.x = a.x + 150;
  a.heading = Math.PI / 2;
  t.heading = Math.PI / 2;
  command(b, 0, { type: "chain", units: [0] });
  run(20);
  assert.equal(t.rigging, 65);
  assert.ok(t.hp > 100 - volley(a) && t.hp < 100);
  command(b, 1, { type: "heal", units: [1] });
  assert.equal(t.heal, false);
  assert.equal(t.rigging, 100);
});
test("a friendly hull screens a target, opposite batteries reload independently and stern rakes double damage", () => {
  const { b, a, t, run } = duel();
  a.x = 450;
  a.heading = Math.PI / 2;
  t.x = 630;
  t.heading = 0;
  b.units.push({ ...a, slot: 1, x: 540, hold: true });
  run(1);
  assert.equal(b.shots.length, 0);
  b.units.pop();
  run(1);
  assert.equal(b.shots[0].damage, volley(a, 2));
  assert.equal(a.portReload, reloadTime(a));
  assert.equal(a.reload, 0);
  t.x = 270;
  run(1);
  assert.equal(b.shots.length, 2);
  assert.equal(a.reload, reloadTime(a));
  assert.ok(a.portReload > 7);
});
test("surviving hull fraction can beat superior numbers at time, with ties for the defender", () => {
  const { b, ships, g } = duel();
  ships[1].members.push({ ...ships[1].members[0] });
  const arena = deploy(ships);
  arena.time = 0.05;
  arena.units[0].hp = 85;
  arena.units[1].hp = 50;
  assert.equal(simulate(arena, ships, g.players, 0.05), 0);
  b.time = 0.05;
  ships[1].members.pop();
  assert.equal(simulate(b, ships, g.players, 0.05), 1);
});

test("ships of the line need more room bow to bow than alongside", () => {
  const { a, t, run } = duel();
  a.kind = t.kind = "line";
  t.x = a.x + 60;
  run(1);
  assert.ok(t.x - a.x > 90);
  a.heading = t.heading = Math.PI / 2;
  t.x = a.x + 60;
  run(1);
  assert.equal(t.x - a.x, 60);
});
