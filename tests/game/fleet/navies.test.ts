import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  order,
  tick,
  upgradeSave,
} from "../../../src/game/core/engine.js";
import {
  type Order,
  type Game,
  cell,
  stats,
  power,
  volley,
  consumption,
  campaignSpeed,
} from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";
import { produce } from "../../../src/game/islands/production.js";
import { navyOf } from "../../../src/game/fleet/navies.js";
import { returnFleets } from "../../../src/game/combat/recovery.js";

function campaign() {
  const g = create(8, [0, 1]);
  for (const [slot, captain] of (
    ["nelson", "cook", "bligh"] as const
  ).entries()) {
    const s = g.ships[slot];
    order(g, 0, {
      type: "captain",
      id: s.id,
      serial: s.members[slot === 0 ? 1 : 0].serial,
      captain,
    });
  }
  return g;
}
const form: Order = {
  type: "navy",
  name: "  The   Channel Fleet  ",
  units: [1, 2],
  admiral: "vane",
};

test("navy orders check the whole roster before changing command", () => {
  const g = campaign();
  for (const change of [
    { units: [] },
    { units: [1, 1] },
    { units: [1, 4] },
    { units: [5] },
    { units: [999] },
    { units: undefined },
    { id: 99 },
    { name: "<b>" },
    { type: "disbandNavy" },
  ]) {
    assert.throws(() => order(g, 0, { ...form, ...change }));
  }
  assert.throws(() =>
    order(
      g,
      0,
      JSON.parse(
        '{"type":"navy","name":"Fleet","units":[1],"admiral":"__proto__"}',
      ) as Order,
    ),
  );
  assert.throws(() => order(g, 1, form));
  assert.equal(g.players[0].navies?.length, undefined);
  order(g, 0, form);
  const [a, b, c] = g.ships;
  assert.equal(navyOf(g, a)?.name, "The Channel Fleet");
  assert.equal(a.navy, b.navy);
  const before = structuredClone(g);
  for (const other of [
    { ...form, units: [3], name: "Southern" },
    { ...form, units: [3], name: "the channel fleet", admiral: undefined },
    { ...form, units: [1], name: "Southern", admiral: undefined },
    { ...form, id: 1, units: [3, 4] },
  ])
    assert.throws(() => order(g, 0, other));
  assert.throws(() => order(g, 1, { type: "disbandNavy", id: 1 }));
  assert.deepEqual(g, before);
  order(g, 0, { type: "navy", units: [3], name: "Southern" });
  assert.notEqual(a.navy, c.navy);
  assert.equal(c.members[0].admiral, undefined);
  order(g, 0, {
    ...form,
    id: 1,
    units: [2],
    admiral: undefined,
    name: "North",
  });
  assert.equal(a.navy, undefined);
  assert.equal(navyOf(g, b)?.name, "North");
  assert.equal(b.members[0].admiral, undefined);
  order(g, 0, { ...form, id: 2, units: [1, 3] });
  assert.equal(c.members[0].admiral, "vane");
  order(g, 0, { type: "disbandNavy", id: 2 });
  assert.equal(c.navy, undefined);
  assert.equal(c.members[0].admiral, undefined);
  assert.equal(c.members[0].captain, "bligh");
  assert.equal(g.players[0].navies?.length, 1);
  order(g, 0, { type: "end" });
  assert.throws(() => order(g, 0, { type: "disbandNavy", id: 1 }));
});

test("each hull stacks exactly one admiral with its captain, including after save and reload", () => {
  const g = campaign(),
    [a, b, c] = g.ships;
  const base = stats(a),
    other = stats(c);
  const hulls = [...a.members, ...b.members],
    prior = hulls.map(power);
  order(g, 0, form);
  assert.deepEqual(
    hulls.map(power),
    prior.map((p) => p + 4),
  );
  assert.equal(stats(a).power, base.power + 12);
  assert.equal(stats(a).speed, base.speed - 1);
  assert.equal(a.mp, base.speed - 1);
  assert.deepEqual(stats(c), other);
  const seen = perspective(g, 1);
  const contact = seen.ships.find((s) => s.id === a.id)!;
  assert.equal(contact.navy, undefined);
  assert.equal(seen.players[0].navies, undefined);
  assert.equal(stats(contact).power, stats(a).power);
  assert.equal(perspective(g, 0).players[0].navies?.length, 1);
  const save = JSON.parse(JSON.stringify(g)) as Game;
  delete save.ships[0].members[2].admiral;
  upgradeSave(save);
  assert.equal(stats(save.ships[0]).power, base.power + 12);
  order(g, 0, { ...form, id: 1, admiral: "march" });
  assert.equal(stats(a).speed, base.speed + 1);
  assert.equal(a.mp, base.speed - 1);
  assert.deepEqual(
    hulls.map(power),
    prior.map((p) => p - 3),
  );
  assert.equal(campaignSpeed(b.members[0]), 8);
  order(g, 0, { ...form, id: 1, units: [1, 2, 3], admiral: "reed" });
  assert.equal(stats(a).burn, base.burn - 2);
  assert.equal(consumption(c.members[0]), 1);
  assert.equal(consumption(b.members[0]), 1);
  assert.deepEqual(
    hulls.map(power),
    prior.map((p) => p - 2),
  );
  const stores = a.food;
  order(g, 0, { type: "sail", id: 1, target: cell(14, 14) });
  assert.equal(stores - a.food, 2 * stats(a).burn);
});

test("splitting, merging and relieving the last captain reconcile flags without moving ships", () => {
  const g = campaign(),
    [a, b] = g.ships;
  order(g, 0, form);
  order(g, 0, { type: "sail", id: 1, target: cell(14, 14) });
  order(g, 0, { type: "detach", id: 1, target: 2 });
  const other = g.ships.at(-1)!;
  assert.equal(other.members[0].admiral, undefined);
  assert.equal(a.navy, 1);
  order(g, 0, { type: "merge", id: 1, target: other.id });
  assert.equal(a.members[2].admiral, "vane");
  order(g, 0, { type: "detach", id: 1, target: 1 });
  assert.equal(a.navy, undefined);
  assert.ok(a.members.every((h) => !h.admiral));
  assert.equal(g.ships.at(-1)!.members[0].admiral, undefined);
  assert.equal(b.navy, 1);
  order(g, 0, {
    type: "captain",
    id: b.id,
    serial: b.members[0].serial,
    captain: null,
  });
  assert.equal(b.navy, undefined);
  assert.equal(g.players[0].navies?.length, 0);
});

test("manual combat carries command into every broadside and drops it when the captain goes down", () => {
  const g = campaign(),
    a = g.ships[0];
  order(g, 0, form);
  g.ships[4].p = g.ships[0].p + 1;
  order(g, 0, { type: "attack", id: 1, target: 5 });
  assert.throws(() => order(g, 0, { type: "disbandNavy", id: 1 }));
  order(g, 0, { type: "manual" });
  const arena = g.duel!.live!;
  for (const u of arena.units) {
    if (u.side) u.hp = 0;
    else {
      assert.equal(u.admiral, "vane");
      assert.equal(volley(u), volley(a.members[u.slot]));
      if (u.slot === 1) u.hp = 0;
    }
  }
  tick(g, 0.05);
  assert.equal(g.reports![0].sides[0].admiral, "vane");
  assert.equal(a.members[0].service?.battles?.[0].admiral, "vane");
  assert.equal(a.navy, undefined);
  assert.ok(a.members.every((h) => !h.admiral));
  assert.equal(g.ships[1].navy, 1);
});

test("a crew withdrawing with its captain retains the flag through repairs", () => {
  const g = campaign();
  order(g, 0, form);
  g.ships[4].p = g.ships[0].p + 1;
  order(g, 0, { type: "attack", id: 1, target: 5 });
  order(g, 0, { type: "retreat" });
  const { fleet, ready } = g.players[0].recovery![0];
  assert.equal(fleet.navy, 1);
  order(g, 0, { ...form, id: 1, units: [fleet.id, 2], admiral: "reed" });
  g.turn = ready;
  returnFleets(g, () => {});
  assert.ok(g.ships.includes(fleet));
  assert.ok(fleet.members.every((h) => h.admiral === "reed"));
});

test("a commissioned ship joins the flag at launch", () => {
  const g = campaign(),
    s = g.ships[0],
    o = g.ports[0];
  order(g, 0, form);
  order(g, 0, { type: "sail", id: 1, target: cell(14, 14) });
  order(g, 0, { type: "commission", id: 1, kind: "frigate" });
  for (let n = 0; o.yard?.length && n < 12; n++) produce(g, o, () => {});
  assert.equal(s.members[3].admiral, "vane");
  assert.equal(power(s.members[3]), 40);
});
