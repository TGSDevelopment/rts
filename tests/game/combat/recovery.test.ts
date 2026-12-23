import assert from "node:assert/strict";
import { test } from "node:test";
import {
  create,
  order,
  tick,
  upgradeSave,
} from "../../../src/game/core/engine.js";
import {
  dist,
  launch,
  ports,
  near,
  type Game,
} from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";
import { posting } from "../../../src/game/fleet/captains.js";
import { rescuePlan, returnFleets } from "../../../src/game/combat/recovery.js";

function battle() {
  const g = create(88, [0, 1, 2, 3], { weather: "calm" }),
    a = g.ships[0],
    b = g.ships[4];
  const h = b.members[2];
  h.xp = 73;
  h.tech = ["canvas", "topsails"];
  h.name = "Seabird";
  h.captain = "cook";
  order(g, 1, { type: "exercise", id: b.id, enabled: true });
  order(g, 0, { type: "attack", id: a.id, target: b.id });
  return { g, a, b, h };
}
function end(g: Game) {
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
}
test("withdrawal concedes the battle, preserves identity and reserves the captain until a berth opens", () => {
  const { g, b, h } = battle();
  assert.throws(() => order(g, 2, { type: "retreat" }));
  order(g, 1, { type: "retreat" });
  const r = g.reports![0];
  assert.equal(r.winner, 0);
  assert.equal(r.withdrew, true);
  assert.ok(r.sides[1].ships.every((v) => v.recovery === "Retreated"));
  const job = g.players[1].recovery![0];
  assert.ok(!g.ships.includes(b));
  assert.equal(job.fleet.training, undefined);
  assert.equal(job.fleet.food, 90);
  assert.equal(job.fleet.members[2], h);
  assert.equal(h.hp, 52);
  assert.equal(h.xp, 73);
  assert.equal(posting(g, 1, "cook")?.h, h);
  assert.equal(perspective(g, 0).players[1].recovery, undefined);
  const copy = structuredClone(g);
  upgradeSave(copy);
  end(copy);
  assert.equal(copy.players[1].recovery?.length, 1);
  const home = ports(copy, 1)[0];
  for (const p of near(home.p))
    if (!copy.ships.some((s) => s.p === p)) launch(copy, 1, p, "brig");
  end(copy);
  assert.equal(copy.players[1].recovery.length, 1);
  copy.ships.pop();
  returnFleets(copy, () => {});
  const returned = copy.ships.at(-1)!;
  assert.equal(returned.name, b.name);
  assert.equal(dist(returned.p, home.p), 1);
  assert.equal(returned.members[2].serial, h.serial);
  assert.deepEqual(returned.members[2].tech, h.tech);
  assert.equal(copy.players[1].recovery.length, 0);
});
test("boats save veteran hulls first, while escorts can tow ships that started critically damaged", () => {
  for (const supported of [false, true]) {
    const { g, b, h } = battle();
    if (supported) b.members[1].hp = 1;
    if (supported) {
      const tender = launch(g, 1, b.p + 1, "supply");
      tender.members[0].tech = ["davits", "hawser"];
    }
    assert.equal(rescuePlan(g, b).support, supported ? 3 : 0);
    order(g, 0, { type: "manual" });
    assert.throws(() => order(g, 1, { type: "retreat" }));
    for (const u of g.duel!.live!.units)
      if (u.side === 1) {
        u.hp = 0;
        u.service!.damage = 23;
      }
    tick(g, 0.05);
    const members = g.players[1].recovery![0].fleet.members;
    assert.equal(members.length, supported ? 3 : 2);
    assert.ok(members.includes(h));
    assert.equal(h.xp, 83);
    assert.equal(h.hp, 10);
    assert.equal(h.service?.damage, 23);
    assert.equal(h.service.battles?.[0].fate, "Rescued");
    assert.equal(
      g.reports![0].sides[1].ships.filter((r) => r.recovery).length,
      members.length,
    );
    end(g);
    end(g);
    assert.ok(g.ships.some((s) => s.members.includes(h)));
    assert.equal(h.service.damage, 23);
  }
});
test("the time limit preserves actual HP on retreat and winners can tow casualties", () => {
  const { g, a, b, h } = battle();
  order(g, 1, { type: "manual" });
  const arena = g.duel!.live!;
  arena.time = 0.05;
  const wreck = a.members[2];
  arena.units[2].hp = 0;
  for (const u of arena.units) if (u.side === 1) u.hp = 20;
  tick(g, 0.05);
  assert.equal(g.players[0].recovery![0].fleet.members[0], wreck);
  assert.equal(
    g.players[1].recovery![0].fleet.members.length,
    b.members.length,
  );
  assert.equal(h.hp, 20);
  assert.equal(h.service?.battles?.[0].opponent, a.name);
  assert.equal(h.service.battles[0].fate, "Retreated");
  assert.equal(a.members[0].service?.battles?.[0].fate, "Victory");
});
test("fast defeat hurts even fresh ships without erasing the fleet", () => {
  const { g } = battle();
  for (const i of [0, 1]) order(g, i, { type: "fast" });
  const r = g.reports![0],
    loser = r.sides[1 - r.winner];
  assert.ok(
    loser.ships.every(
      (v) => v.recovery === "Retreated" && v.end > 0 && v.end < v.start,
    ),
  );
  assert.deepEqual(
    g.players[loser.owner].recovery![0].fleet.members.map((h) => h.hp),
    loser.ships.map((v) => v.end),
  );
});
test("a crew keeps its first opponent and commander long after the battle archive rotates", () => {
  const { g, a } = battle();
  const h = a.members[0];
  h.captain = "nelson";
  for (let n = 0; n < 14; n++) {
    if (n) {
      delete h.captain;
      const rival = launch(g, 1, a.p + 1, "brig", "Rival " + n);
      a.mp = 1;
      order(g, 0, { type: "attack", id: a.id, target: rival.id });
    }
    order(g, 1, { type: "retreat" });
  }
  const records = h.service!.battles!;
  assert.equal(records.length, 12);
  assert.equal(records.at(-1)?.captain, "nelson");
  assert.equal(records[0].opponent, "Rival 13");
  assert.equal(g.reports?.length, 5);
});
test("a navy with no home port cannot withdraw or salvage ships", () => {
  const { g } = battle();
  g.ports = g.ports.filter((o) => o.owner !== 1);
  assert.throws(() => order(g, 1, { type: "retreat" }));
  order(g, 1, { type: "manual" });
  for (const u of g.duel!.live!.units) if (u.side === 1) u.hp = 0;
  tick(g, 0.05);
  assert.equal(g.players[1].recovery, undefined);
  assert.ok(g.reports![0].sides[1].ships.every((h) => !h.recovery));
});
