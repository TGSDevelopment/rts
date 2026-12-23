import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  order,
  tick,
  upgradeSave,
} from "../../../src/game/core/engine.js";
import { perspective } from "../../../src/game/core/sight.js";
import { reefs, squares, nearby } from "../../../src/game/combat/salvo.js";
import { type Game, launch } from "../../../src/game/core/world.js";

function battle(solo = false) {
  const g = create(1, solo ? [0] : [0, 1, 2, 3]);
  const [a, , , , b] = g.ships;
  order(g, 0, { type: "attack", id: a.id, target: b.id });
  a.members = a.members.slice(0, 1);
  order(g, 0, { type: "salvo" });
  return { g, a, b, grid: g.duel!.salvo! };
}
test("deployment and scans remain private, even after a reload", () => {
  const { g, grid } = battle();
  const [me, them] = grid.boards;
  assert.equal(grid.turn, -1);
  assert.throws(() => order(g, 2, { type: "ready" }));
  assert.throws(() =>
    order(g, 0, { type: "place", id: 0, target: 7, enabled: false }),
  );
  assert.throws(() =>
    order(g, 0, { type: "place", id: 0, target: 10, enabled: true }),
  );
  order(g, 0, { type: "place", id: 0, target: 0, enabled: true });
  assert.deepEqual(me.layout, [[0, 8, 16]]);
  order(g, 0, { type: "ready" });
  assert.throws(() => order(g, 0, { type: "scatter" }));
  order(g, 1, { type: "ready" });
  assert.equal(grid.turn, 0);
  assert.equal(grid.left, 2);
  assert.equal(me.flares, 3);
  assert.equal(them.flares, 2);
  assert.throws(() => order(g, 1, { type: "fire", target: 2 }));
  assert.throws(() => order(g, 0, { type: "fire", target: 10 }));
  assert.throws(() => order(g, 0, { type: "fast" }));
  const target = them.layout[0][0];
  const n = them.layout.flat().filter((q) => nearby(target, q)).length;
  order(g, 0, { type: "flare", target });
  assert.equal(me.scans[0].count, n);
  const view = perspective(g, 1).duel!.salvo!.boards[0];
  assert.deepEqual(view.layout, []);
  assert.deepEqual(view.scans, []);
  assert.deepEqual(view.ships, []);
  assert.equal(perspective(g, 2).duel, undefined);
  assert.equal(grid.left, 1);
  const save: Game = JSON.parse(JSON.stringify(g));
  upgradeSave(save);
  order(save, 0, { type: "fire", target });
  const next = save.duel!.salvo!;
  assert.equal(next.left, 3);
  assert.equal(next.turn, 1);
  assert.equal(next.boards[0].scans[0].count, n - 1);
  assert.equal(next.boards[0].shots[0].hit, true);
  assert.equal(next.boards[1].ships[0].end, 67);
  assert.equal(perspective(save, 1).duel!.salvo!.boards[0].shots[0].hit, true);
});
test("sunk ships reduce salvo size and grid victories pay campaign rewards with actual damage", () => {
  const { g, a, b, grid } = battle();
  const [me, them] = grid.boards;
  order(g, 1, { type: "ready" });
  order(g, 0, { type: "ready" });
  const fire = (i: number, target: number) =>
    order(g, i, { type: "fire", target });
  const misses = squares.filter(
    (p) => !reefs.includes(p) && !me.layout.flat().includes(p),
  );
  const targets = them.layout.flat();
  fire(0, targets.shift()!);
  assert.throws(() => fire(0, me.shots[0].cell));
  fire(0, targets.shift()!);
  fire(1, me.layout[0][0]);
  fire(1, misses.pop()!);
  fire(1, misses.pop()!);
  fire(0, targets.shift()!);
  assert.equal(me.shots[2].sunk, "brig");
  fire(0, targets.shift()!);
  assert.equal(grid.left, 2);
  while (g.duel) {
    if (grid.turn === 0) fire(0, targets.shift()!);
    else fire(1, misses.pop()!);
  }
  assert.equal(g.ships.includes(b), false);
  assert.equal(a.members[0].hp, 67);
  assert.equal(a.members[0].service!.hits, 8);
  assert.equal(a.members[0].xp, 40);
  const report = g.reports![0];
  assert.equal(report.rounds, 4);
  assert.equal(report.loot.gold, 175);
  assert.equal(report.sides[0].ships[0].end, 67);
  assert.ok(report.sides[1].ships.every((h) => !h.end));
  assert.equal(
    report.sides[1].ships.filter((h) => h.recovery === "Rescued").length,
    2,
  );
  assert.equal(g.players[1].recovery?.[0].fleet.members.length, 2);
});
test("solo AI fires for itself while multiplayer timeouts advance deployment and play", () => {
  const { g, grid } = battle(true);
  order(g, 0, { type: "ready" });
  for (const target of squares
    .filter(
      (q) => !reefs.includes(q) && !grid.boards[1].layout.flat().includes(q),
    )
    .slice(0, 2))
    order(g, 0, { type: "fire", target });
  assert.equal(grid.turn, 0);
  assert.equal(grid.round, 2);
  assert.equal(g.duel!.deadline, 0);
  assert.equal(grid.boards[1].shots.length + grid.boards[1].scans.length, 3);
  const pvp = battle().g;
  for (let i = 0; i < 130 && pvp.duel; i++) {
    pvp.duel.deadline = 1;
    tick(pvp, 0.05);
  }
  assert.equal(pvp.duel, undefined);
  assert.ok(pvp.reports![0].rounds);
});
test("five capital ships deploy legally with reefs and cannot overlap", () => {
  const g = create(2, [0, 1]);
  const a = launch(g, 0, 0, "line", "West", ["line", "line", "line", "line"]);
  const b = launch(g, 1, 1, "line", "East", ["line", "line", "line", "line"]);
  order(g, 0, { type: "attack", id: a.id, target: b.id });
  order(g, 1, { type: "salvo" });
  const layout = g.duel!.salvo!.boards[0].layout;
  assert.equal(new Set(layout.flat()).size, 25);
  assert.ok(layout.flat().every((p) => !reefs.includes(p)));
  assert.throws(() =>
    order(g, 0, {
      type: "place",
      id: 0,
      target: layout[1][0],
      enabled: layout[1][1] - layout[1][0] === 8,
    }),
  );
});
