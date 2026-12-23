import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order } from "../../../src/game/core/engine.js";
import { perspective } from "../../../src/game/core/sight.js";
import { peaceful, dividend } from "../../../src/game/diplomacy/diplomacy.js";
import { ports } from "../../../src/game/core/world.js";
test("invitations are private and voluntary, trade pacts pay once and expire", () => {
  const g = create(41, [0, 1, 2, 3], { events: "off" });
  const offer = () => order(g, 0, { type: "treaty", target: 1, enabled: true });
  const ratify = () => order(g, 1, { type: "ratify", target: 0 });
  const gold = g.players[0].gold;
  offer();
  assert.equal(perspective(g, 2).pacts?.length, 0);
  assert.equal(perspective(g, 1).pacts?.length, 1);
  assert.equal(g.players[0].gold, gold);
  assert.throws(() => order(g, 0, { type: "ratify", target: 1 }));
  order(g, 1, { type: "refuse", target: 0 });
  assert.throws(ratify);
  offer();
  ratify();
  assert.equal(g.players[0].gold, gold - 150);
  assert.equal(g.players[1].gold, gold + 150);
  assert.throws(ratify);
  assert.equal(dividend(g, 0, 0), 0);
  assert.equal(dividend(g, 1, 10), 20);
  assert.equal(dividend(g, 2, 20), 0);
  const attack = () =>
    order(g, 0, { type: "attack", id: g.ships[0].id, target: g.ships[4].id });
  assert.throws(attack);
  for (let n = 0; n < 6; n++)
    for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(peaceful(g, 0, 1), false);
  assert.equal(dividend(g, 0, 10), 0);
  attack();
  assert.ok(g.duel);
});
test("truce prevents coastal fire, bombardment and landing without blocking unrelated rivals", () => {
  const g = create(47, [0, 2, 3], { weather: "calm" });
  const s = g.ships[0],
    o = ports(g, 1)[0];
  s.p = o.p + 1;
  order(g, 0, { type: "treaty", target: 1, enabled: false });
  assert.equal(peaceful(g, 1, 0), true);
  assert.equal(peaceful(g, 1, 2), false);
  const hp = s.members[0].hp;
  for (const type of ["bombard", "claim"])
    assert.throws(() => order(g, 0, { type, id: s.id, target: o.p }));
  for (const i of [0, 2, 3]) order(g, i, { type: "end" });
  assert.equal(s.members[0].hp, hp);
});
