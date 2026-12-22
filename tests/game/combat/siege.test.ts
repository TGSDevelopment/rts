import { test } from "node:test";
import assert from "node:assert/strict";
import {
  create,
  order,
  tick,
  upgradeSave,
} from "../../../src/game/core/engine.js";
import {
  captureCrew,
  income,
  siegeStores,
  yields,
} from "../../../src/game/islands/colony.js";
import { perspective } from "../../../src/game/core/sight.js";
import {
  type Game,
  land,
  ports,
  stats,
  sumStock,
} from "../../../src/game/core/world.js";

function landing(level = 1) {
  const g = create(7, [0, 1, 2, 3]);
  const o = g.ports[1],
    s = g.ships[0];
  Object.assign(o, { owner: 1, level, stock: 120 });
  upgradeSave(g);
  s.p = o.p + 1;
  const start = () => order(g, 0, { type: "claim", id: s.id, target: o.p });
  return { g, o, s, start };
}
function end(g: Game) {
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  assert.equal(g.duel, undefined);
}

test("a siege locks the landing fleet, saves progress and awards the full local stock and withheld production once", () => {
  const { g, o, s, start } = landing(2);
  o.works = { fort: 1, market: 1 };
  const crew = g.players[0].crew,
    supplies = s.food;
  start();
  assert.equal(g.players[0].crew, crew - captureCrew(o));
  assert.equal(o.owner, 1);
  assert.equal(o.siege?.goal, 4);
  assert.throws(start);
  assert.throws(() => order(g, 0, { type: "assault", id: o.p }));
  assert.throws(() => order(g, 0, { type: "withdraw", id: o.p + 1 }));
  assert.throws(() => order(g, 1, { type: "build", id: o.p, kind: "scout" }));
  assert.throws(() => order(g, 1, { type: "improve", id: o.p, work: "fort" }));
  assert.throws(() => order(g, 2, { type: "rally", id: o.p }));
  const cash = g.players[1].gold;
  const paid = income(g, 1);
  end(g);
  assert.equal(g.players[1].gold, cash + paid.gold);
  assert.equal(s.mp, 0);
  assert.throws(() => order(g, 0, { type: "sail", id: s.id, target: s.p + 1 }));
  assert.equal(o.siege?.progress, 1);
  order(g, 0, { type: "assault", id: o.p });
  assert.throws(() => order(g, 0, { type: "assault", id: o.p }));
  assert.equal(g.players[0].crew, crew - captureCrew(o) - 10);
  const save: Game = JSON.parse(JSON.stringify(g));
  upgradeSave(save);
  const port = land(save, o.p)!;
  end(save);
  assert.equal(port.siege?.progress, 3);
  assert.equal(port.owner, 1);
  const p = save.players[0],
    held = port.siege!,
    y = yields(port),
    inc = income(save, 0);
  const gold = p.gold + inc.gold + held.gold + y.gold;
  const wood = p.wood + inc.wood + held.wood + y.wood;
  const stores = port.stock + y.food - y.upkeep;
  end(save);
  assert.equal(port.owner, 0);
  assert.equal(port.siege, undefined);
  assert.equal(port.stock, stores);
  assert.equal(sumStock(save, 0), stores + save.ports[0].stock);
  assert.equal(p.gold, gold);
  assert.equal(p.wood, wood);
  assert.equal(save.ships[0].food, supplies - 3 * siegeStores(port));
  assert.equal(port.works?.fort, 0);
  assert.equal(port.works?.market, 1);
  assert.equal(port.morale, 20);
  assert.match(perspective(save, 0).log[0], /occupied.*gold.*timber.*stores/);
  assert.throws(() => order(save, 0, { type: "withdraw", id: o.p }));
  const next = income(save, 0);
  end(save);
  assert.equal(p.gold, gold + next.gold);
});

test("routes pause in both directions, escorts are released on capture and enemy dock services end", () => {
  const { g, o, start } = landing();
  const home = ports(g, 1).find((v) => v !== o)!;
  const merchant = g.ships[8],
    escort = g.ships[5],
    inbound = g.ships[7];
  merchant.route = { from: home.p, to: o.p, cargo: 20 };
  inbound.route = { from: o.p, to: home.p, cargo: 5 };
  escort.escort = merchant.id;
  const orig = merchant.p;
  start();
  end(g);
  assert.equal(merchant.p, orig);
  assert.equal(merchant.route.cargo, 20);
  assert.equal(inbound.route.from, o.p);
  assert.equal(escort.escort, merchant.id);
  merchant.p = o.p - 1;
  merchant.food = 1;
  merchant.members[0].hp = 10;
  assert.throws(() =>
    order(g, 1, { type: "refuel", id: merchant.id, target: o.p }),
  );
  end(g);
  assert.equal(o.owner, 0);
  assert.equal(merchant.route, undefined);
  assert.equal(inbound.route, undefined);
  assert.equal(escort.escort, undefined);
  assert.equal(merchant.food, 1);
  assert.equal(merchant.members[0].hp, 10);
  assert.throws(() =>
    order(g, 1, { type: "refuel", id: merchant.id, target: o.p }),
  );
});

test("a barricade buys an advance, and relief, withdrawal and starvation return impounded income to the defender", () => {
  for (const how of ["relief", "withdraw", "starvation"]) {
    const { g, o, s, start } = landing();
    start();
    order(g, 1, { type: "rally", id: o.p });
    assert.equal(o.stock, 95);
    assert.equal(o.siege?.goal, 3);
    assert.throws(() => order(g, 1, { type: "rally", id: o.p }));
    end(g);
    const held = { ...o.siege! },
      balance = g.players[1].gold;
    if (how === "withdraw") {
      assert.throws(() => order(g, 1, { type: "withdraw", id: o.p }));
      order(g, 0, { type: "withdraw", id: o.p });
      assert.equal(g.players[1].gold, balance + held.gold);
    } else {
      const gain = income(g, 1).gold + yields(o).gold;
      if (how === "relief") g.ships[4].p = o.p - 1;
      else s.food = 0;
      end(g);
      assert.equal(g.players[1].gold, balance + held.gold + gain);
    }
    assert.equal(o.owner, 1);
    assert.equal(o.siege, undefined);
  }
});

test("the camp can be supplied at sea and a victory counts only once occupation succeeds", () => {
  const { g, o, s, start } = landing();
  for (const port of g.ports
    .filter((v) => v !== o && v.owner < 0)
    .slice(0, 6)) {
    port.owner = 0;
    port.level = 1;
  }
  s.food = 0;
  const hp = stats(s).hp;
  assert.throws(start);
  assert.equal(stats(s).hp, hp);
  s.food = siegeStores(o);
  start();
  end(g);
  assert.equal(g.winner, undefined);
  assert.equal(s.food, 0);
  const tender = g.ships[2];
  tender.p = s.p + 1;
  order(g, 0, { type: "transfer", id: tender.id, target: s.id });
  end(g);
  assert.equal(g.winner, 0);
});

test("an AI landing gives the defender time to rally and send a relief ship", () => {
  const { g, o, s } = landing();
  // Enough for the camp, but not enough to reach the raiders' home port.
  s.food = 3 * siegeStores(o);
  g.players[0].human = false;
  g.players[0].gold = 0;
  const defender = g.ships[4];
  g.ships = [s, defender];
  defender.p = o.p - 6;
  const advance = () => {
    for (let i = 1; i < 4; i++) order(g, i, { type: "end" });
  };
  advance();
  assert.equal(o.owner, 1);
  assert.equal(o.siege?.progress, 1);
  order(g, 1, { type: "rally", id: o.p });
  advance();
  assert.equal(o.siege?.progress, 2);
  defender.p = o.p - 1;
  advance();
  assert.equal(o.siege, undefined);
  assert.equal(o.owner, 1);
});

test("nearby AI warships sail to relieve a besieged harbor", () => {
  const { g, o, s, start } = landing();
  g.players[1].human = false;
  g.players[1].gold = 0;
  const defender = g.ships[5];
  g.ships = [s, defender];
  defender.p = o.p - 2;
  start();
  for (const i of [0, 2, 3]) order(g, i, { type: "end" });
  assert.equal(o.siege, undefined);
  assert.equal(o.owner, 1);
  assert.ok(perspective(g, 0).log.some((line) => line.includes("Relief")));
});

test("only participants see siege details, and sinking the supporting fleet immediately lifts the siege", () => {
  const { g, o, s, start } = landing();
  g.ships[10].p = o.p + 2;
  start();
  assert.equal(land(perspective(g, 0), o.p)?.siege?.fleet, s.id);
  assert.equal(land(perspective(g, 0), o.p)?.stock, 0);
  assert.equal(land(perspective(g, 1), o.p)?.siege?.fleet, s.id);
  assert.equal(land(perspective(g, 2), o.p)?.siege, undefined);
  assert.deepEqual(perspective(g, 2).log, []);
  const rescuer = g.ships[4];
  rescuer.p = s.p + 1;
  order(g, 1, { type: "attack", id: rescuer.id, target: s.id });
  order(g, 0, { type: "manual" });
  for (const u of g.duel!.live!.units) if (u.side === 1) u.hp = 0;
  tick(g, 0.05);
  assert.equal(g.duel, undefined);
  assert.equal(o.siege, undefined);
  assert.equal(o.owner, 1);
});
