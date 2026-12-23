import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  order,
  tick,
  upgradeSave,
} from "../../../src/game/core/engine.js";
import {
  cell,
  launch,
  dist,
  stats,
  type Game,
  canMove,
} from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";
import { detached } from "../../../src/game/fleet/automation.js";

function setup() {
  const g = create(11, [0, 1, 2, 3]);
  g.ships = [];
  g.ports = g.ports.filter((o) => o.owner !== -1);
  const home = g.ports[0];
  home.p = cell(10, 12);
  home.stock = 300;
  const parent = launch(g, 0, home.p + 11, "brig", "Tempest", ["supply"]);
  return { g, home, parent };
}
function end(g: Game) {
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(g.duel, undefined);
}
test("a real tender tracks a moving parent, burning stores and preserving its registry across saves", () => {
  const { g, parent, home } = setup();
  g.whales = []; // Isolate the tender’s cargo and fuel from fishing income.
  const hull = parent.members[1],
    id = parent.id;
  order(g, 0, {
    type: "captain",
    id,
    serial: parent.members[0].serial,
    captain: "nelson",
  });
  order(g, 0, {
    type: "navy",
    units: [id],
    name: "West Indies",
    admiral: "reed",
  });
  assert.equal(hull.admiral, "reed");
  hull.tech = ["frames"];
  hull.hp = 40;
  const start = parent.p;
  parent.food = 93;
  order(g, 0, { type: "restock", id, threshold: 40 });
  end(g);
  assert.equal(detached(g, parent), undefined);
  parent.food = 92;
  end(g);
  const tender = detached(g, parent)!;
  assert.equal(tender.members[0], hull);
  assert.equal(hull.admiral, undefined);
  assert.equal(tender.steps, 4);
  assert.equal(parent.food + tender.food, 92 - 4 * 2);
  assert.equal(canMove(tender), 0);
  assert.throws(() =>
    order(g, 0, { type: "sail", id: tender.id, target: tender.p + 1 }),
  );
  assert.equal(parent.members.length, 1);
  const stock = home.stock;
  end(g);
  assert.equal(tender.shuttle?.leg, "return");
  assert.equal(dist(tender.p, home.p), 1);
  assert.ok(home.stock < stock);
  const load = tender.food;
  assert.equal(load, stats(tender).cap);
  order(g, 0, { type: "sail", id, target: start + 2 });
  order(g, 0, { type: "sail", id, target: start + 4 });
  const save: Game = JSON.parse(JSON.stringify(g));
  upgradeSave(save);
  const s = save.ships[0];
  end(save);
  end(save);
  assert.ok(detached(save, s), "must not rejoin at the original position");
  end(save);
  assert.equal(s.p, start + 4);
  assert.equal(detached(save, s), undefined);
  assert.equal(s.members[1].serial, hull.serial);
  assert.equal(s.members[1].admiral, "reed");
  assert.equal(s.members[1].hp, 44); // One night of harbor repairs.
  assert.deepEqual(s.members[1].tech, ["frames"]);
  assert.equal(s.food, parent.food + load - 13 * 2);
  assert.equal(s.restock, 40);
});
test("solo supply ships watch a friendly recipient and use the closer stocked outpost", () => {
  const { g, parent, home } = setup();
  const post = {
    ...home,
    name: "New haven",
    p: parent.p + 4,
    level: 1,
    stock: 200,
  };
  g.ports.push(post);
  const solo = launch(g, 0, parent.p + 1, "supply");
  solo.food = 50;
  const set = {
    type: "restock",
    id: solo.id,
    target: parent.id,
    threshold: 50,
  };
  assert.throws(() => order(g, 0, { ...set, target: solo.id }));
  assert.throws(() => order(g, 1, set));
  assert.throws(() => order(g, 0, { ...set, threshold: 101 }));
  order(g, 0, set);
  end(g);
  assert.equal(solo.steps, 0);
  parent.food = 30;
  end(g);
  assert.ok(post.stock < 100);
  assert.ok(home.stock >= 300);
  assert.ok(parent.food > 120);
  assert.ok(solo.food >= 10);
  assert.equal(solo.shuttle?.leg, "wait");
  order(g, 0, { type: "restock", id: solo.id, threshold: 0 });
  assert.equal(solo.shuttle, undefined);
});
test("a depleted fleet can dispatch on refreshed movement and losing its tender ends the order", () => {
  const { g, parent } = setup();
  parent.food = 60;
  parent.mp = 0;
  order(g, 0, { type: "restock", id: parent.id, threshold: 35 });
  end(g);
  const tender = detached(g, parent)!;
  assert.equal(tender.steps, 1);
  const foe = launch(g, 1, tender.p - 1, "frigate");
  order(g, 1, { type: "attack", id: foe.id, target: tender.id });
  order(g, 0, { type: "manual" });
  g.duel!.live!.units[1].hp = 0;
  tick(g, 0.05);
  assert.equal(detached(g, parent), undefined);
  assert.equal(parent.restock, undefined);
  assert.equal(parent.members.length, 1);
});
test("exploration charts a safe course, pauses near enemies, and stops on request", () => {
  const { g, parent, home } = setup();
  parent.p = home.p + 1;
  const area = perspective(g, 0).sight!.known.length;
  const start = parent.p;
  const id = parent.id;
  order(g, 0, { type: "explore", id, enabled: true });
  end(g);
  assert.notEqual(parent.p, start);
  assert.ok(parent.steps <= stats(parent).speed);
  assert.ok(perspective(g, 0).sight!.known.length > area);
  const enemy = launch(g, 1, parent.p + 1, "brig");
  assert.equal(
    perspective(g, 1).ships.find((s) => s.id === id)?.explore,
    undefined,
  );
  const last = parent.p;
  end(g);
  assert.equal(parent.p, last);
  assert.match(parent.autoNote!, /enemy/);
  enemy.p = cell(50, 30);
  order(g, 0, { type: "explore", id, enabled: false });
  end(g);
  assert.equal(parent.p, last);
});

test("a recalled tender rejoins once and stays home until re-enabled", () => {
  const { g, parent } = setup();
  parent.food = 55;
  order(g, 0, { type: "restock", id: parent.id, threshold: 40 });
  end(g);
  const ship = detached(g, parent)!;
  assert.ok(ship);
  order(g, 0, { type: "restock", id: ship.id, threshold: 0 });
  assert.equal(ship.shuttle?.leg, "return");
  end(g);
  end(g);
  assert.equal(parent.restock, undefined);
  assert.equal(parent.members.length, 2);
  assert.equal(g.ships.length, 1);
  assert.equal(parent.food, 55 - 7 * 2);
});

test("a tender loses its parent safely and never resupplies the victor", () => {
  const { g, parent } = setup();
  parent.food = 60;
  order(g, 0, { type: "restock", id: parent.id, threshold: 40 });
  end(g);
  const ship = detached(g, parent)!;
  const enemy = launch(g, 1, parent.p + 1, "brig");
  order(g, 1, { type: "attack", id: enemy.id, target: parent.id });
  order(g, 1, { type: "manual" });
  g.duel!.live!.units[1].hp = 0;
  tick(g, 0.05);
  assert.equal(ship.shuttle, undefined);
  assert.equal(ship.owner, 0);
  assert.ok(canMove(ship) > 0);
  assert.equal(g.ships.length, 2);
});
