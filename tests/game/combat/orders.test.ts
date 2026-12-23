import { test } from "node:test";
import assert from "node:assert/strict";
import { order, tick, upgradeSave } from "../../../src/game/core/engine.js";
import { exercise } from "../../../src/game/combat/exercise.js";
import {
  command,
  firingRange,
  fireControl,
} from "../../../src/game/combat/tactics.js";
import { bankAt, speedFactor } from "../../../src/game/combat/waters.js";

function practice(waters = "open", seed = 25) {
  const g = exercise(
    {
      hull00: "line",
      hull01: "scout",
      hull02: "brig",
      hull10: "frigate",
      waters,
    },
    seed,
  );
  order(g, 0, { type: "manual" });
  const b = g.duel!.live!;
  const [flag, scout, brig, foe] = b.units;
  return { g, b, flag, scout, brig, foe };
}

test("escorts return to station and leave ammunition, hold fire and repairs to the player", () => {
  const { g, b, flag, scout, brig, foe } = practice();
  assert.equal(flag.flagship, true);
  assert.equal(flag.auto, undefined);
  assert.equal(scout.auto, "guard");
  assert.equal(brig.auto, "guard");
  foe.x = 1400;
  Object.assign(scout, { x: 660, y: flag.y + 111, heading: Math.PI, hp: 5 });
  for (const type of ["chain", "hold"]) command(b, 0, { type, units: [1] });
  for (let i = 0; i < 240; i++) tick(g, 0.05);
  assert.ok(Math.hypot(scout.x - flag.x, scout.y - flag.y) < 150);
  assert.ok(scout.heal && scout.chain && scout.hold);
  assert.equal(scout.hp, 5);
  command(b, 0, { type: "engage", units: [1] });
  assert.equal(scout.auto, "engage");
  command(b, 0, { type: "steer", units: [1], x: -200, y: 840 });
  assert.equal(scout.auto, undefined);
  assert.deepEqual(scout.course, [{ x: -200, y: 840 }]);
  command(b, 0, { type: "guard", units: [1] });
  assert.deepEqual(scout.course, []);
  command(b, 0, { type: "focus", units: [1], target: 3 });
  assert.equal(scout.auto, undefined);
  assert.equal(scout.target, 3);
  command(b, 0, { type: "stop", units: [1] });
  assert.equal(scout.target, undefined);
});
test("raising the flag transfers command of one friendly ship and survives a save", () => {
  const { g, b, flag, scout } = practice();
  const raise = (...units: number[]) =>
    command(b, 0, { type: "flagship", units });
  assert.throws(() => raise(3), /fleet/);
  assert.throws(() => raise(0, 1), /one flagship/);
  raise(1);
  assert.equal(flag.auto, "guard");
  assert.equal(scout.auto, undefined);
  assert.equal(scout.flagship, true);
  const copy = structuredClone(g);
  upgradeSave(copy);
  assert.deepEqual(
    copy.duel!.live!.units.map((u) => u.flagship),
    [false, true, false, true],
  );
});
test("surviving guards engage after flagship loss until a new flag is raised", () => {
  const { g, b, flag, scout, brig, foe } = practice();
  b.shots.push({
    from: 3,
    start: { x: foe.x, y: foe.y },
    x: flag.x,
    y: flag.y,
    damage: 1000,
    time: 0.01,
    duration: 0.5,
  });
  tick(g, 0.05);
  assert.equal(flag.hp, 0);
  assert.equal(scout.auto, "engage");
  assert.equal(brig.auto, "engage");
  const guard = () => command(b, 0, { type: "guard", units: [1] });
  assert.throws(guard, /flagship/);
  command(b, 0, { type: "flagship", units: [2] });
  guard();
  assert.equal(scout.auto, "guard");
});
test("encounter seed reproduces wind, approach and banks away from deployment", () => {
  const { b } = practice("random");
  assert.deepEqual(practice("random").b, b);
  assert.notDeepEqual(practice("random", 26).b.banks, b.banks);
  assert.ok(b.banks?.length);
  assert.ok(b.units.every((u) => !bankAt(b, u)));
  assert.deepEqual(practice().b.banks, []);
});
test("shoal draft, direction of tide and mist change sailing and gunnery", () => {
  const { b, flag, scout } = practice("shoal");
  const reef = b.banks![0];
  assert.ok(speedFactor(reef, flag) < speedFactor(reef, scout));
  const tide = practice("current").b.banks![0];
  flag.heading = tide.direction;
  assert.ok(speedFactor(tide, flag) > 1);
  flag.heading += Math.PI;
  assert.ok(speedFactor(tide, flag) < 1);
  const mist = practice("mist").b;
  const range = firingRange(mist, flag);
  flag.x = mist.banks![0].x;
  flag.y = mist.banks![0].y;
  assert.equal(firingRange(mist, flag), range * 0.65);
  mist.fog = true;
  assert.equal(firingRange(mist, flag), range * 0.65);
});

test("target hints match the gun arcs, screening and actual volley", () => {
  const { g, b, flag, scout, foe } = practice();
  flag.heading = 0;
  foe.y = flag.y;
  assert.equal(fireControl(b, flag, foe).status, "range");
  foe.x = flag.x + 140;
  assert.equal(fireControl(b, flag, foe).status, "arc");
  flag.heading = Math.PI / 2;
  scout.x = flag.x + 70;
  scout.y = flag.y;
  assert.equal(fireControl(b, flag, foe).status, "blocked");
  scout.y += 100;
  assert.equal(fireControl(b, flag, foe).status, "ready");
  tick(g, 0.05);
  const volley = b.shots.find((s) => s.from === 0)!;
  assert.equal(volley.heading, flag.heading);
  assert.equal(volley.time, volley.duration);
  assert.equal(fireControl(b, flag, foe).status, "loading");
  assert.ok(flag.portReload && !flag.reload);
  for (let i = 0; i < 11; i++) tick(g, 0.05);
  assert.ok(b.fx.some((f) => f.volley === volley && f.hit));
});
