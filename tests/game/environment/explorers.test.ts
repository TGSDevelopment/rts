import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order, upgradeSave } from "../../../src/game/core/engine.js";
import { land, near, launch, type Game } from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";
import {
  discoveries,
  report,
} from "../../../src/game/environment/explorers.js";
import { expedition } from "../../../src/game/ai/rivals.js";

function finish(g: Game) {
  for (const i of [0, 1, 2, 3])
    if (g.players[i].human) order(g, i, { type: "end" });
}
function voyage() {
  const g = create(27, [0, 1, 2, 3], { weather: "calm" });
  for (let i = 0; i < 3; i++) finish(g);
  return g;
}
test("reports chart the same island for each captain without granting vision or moving land", () => {
  const g = voyage(),
    d = g.discovery!;
  assert.equal(d.announced, 4);
  assert.equal(d.until, 11);
  const old = create(27, []);
  assert.deepEqual(
    g.ports.map((o) => o.p),
    old.ports.map((o) => o.p),
  );
  assert.deepEqual(voyage().discovery, d);
  const remote = launch(g, 1, near(d.p)[0], "scout");
  for (const i of [0, 1, 2, 3]) {
    const view = perspective(g, i);
    assert.deepEqual(view.discovery, d);
    assert.ok(view.log.some((line) => line.includes(report(g))));
    assert.equal(land(view, d.p)!.owner, -1);
    if (i !== 1) {
      assert.ok(view.sight!.known.includes(d.p));
      assert.ok(!view.sight!.clear.includes(d.p));
      assert.ok(!view.ships.some((s) => s.id === remote.id));
    }
  }
  const restored = JSON.parse(JSON.stringify(g)) as Game;
  upgradeSave(restored);
  assert.deepEqual(perspective(restored, 0).discovery, d);
  assert.equal(report(restored), report(g));
});

test("only a paid first outpost wins the find and its crew keeps the story", () => {
  const g = voyage(),
    d = g.discovery!,
    o = land(g, d.p)!;
  d.find = "wreck";
  g.turn = d.until;
  const s = launch(g, 0, near(o.p)[0], "brig", "Resolute", ["brig", "scout"]);
  const player = g.players[0],
    wood = player.wood;
  player.gold = 119;
  const act = { type: "claim", id: s.id, target: o.p };
  assert.throws(() => order(g, 0, act));
  assert.equal(g.discovery, d);
  player.gold = 120;
  order(g, 0, act);
  assert.equal(player.gold, 120);
  assert.equal(player.wood, wood + 35);
  assert.equal(g.discovery, undefined);
  assert.equal(o.owner, 0);
  assert.throws(() => order(g, 0, act));
  for (const h of s.members)
    assert.deepEqual(h.service?.discoveries, [{ turn: 11, island: o.name }]);
  const rival = perspective(g, 2);
  assert.ok(rival.log.some((l) => l.includes("won the race")));
  assert.equal(land(rival, o.p)?.owner, 0);
  assert.equal(land(rival, o.p)?.stock, 0);
});

test("expired leads stay on the chart, never pay late and are not advertised twice", () => {
  const g = voyage(),
    d = g.discovery!;
  g.turn = d.until;
  finish(g);
  assert.equal(perspective(g, 0).discovery, undefined);
  const chart = perspective(g, 0);
  assert.ok(chart.log.some((l) => l.includes("has been salvaged")));
  assert.ok(land(chart, d.p)?.seen);
  g.turn = 14;
  discoveries(g);
  assert.ok(g.discovery);
  assert.notEqual(g.discovery.p, d.p);
  const s = launch(g, 0, near(d.p)[0], "scout"),
    gold = g.players[0].gold;
  order(g, 0, { type: "claim", id: s.id, target: d.p });
  assert.equal(g.players[0].gold, gold - 120);
});

test("an AI expedition can win before its usual settlement turn, but must afford the trip", () => {
  const g = voyage(),
    d = g.discovery!;
  g.players[1].human = false;
  g.ships = [];
  const s = launch(g, 1, near(d.p)[0], "scout");
  assert.equal(expedition(g, 1), undefined);
  g.rules!.difficulty = "hard";
  assert.equal(expedition(g, 1)?.ship, s);
  g.rules!.difficulty = "easy";
  g.turn = 5;
  assert.equal(expedition(g, 1), undefined);
  g.rules!.difficulty = "normal";
  g.players[1].gold = 0;
  assert.equal(expedition(g, 1), undefined);
  g.players[1].gold = 1000;
  assert.equal(expedition(g, 1)?.ship, s);
  finish(g);
  assert.equal(land(g, d.p)?.owner, 1);
  assert.equal(g.discovery, undefined);
});

test("no survey is issued when there are no suitable islands", () => {
  const g = create(27, [0]);
  g.ports = g.ports.filter((o) => o.level);
  g.turn = 4;
  discoveries(g);
  assert.equal(g.discovery, undefined);
});
