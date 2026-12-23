import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order, upgradeSave } from "../../../src/game/core/engine.js";
import { ports, type Game } from "../../../src/game/core/world.js";
import { perspective } from "../../../src/game/core/sight.js";
import {
  network,
  productivity,
  waiting,
  refund,
} from "../../../src/game/islands/production.js";
function next(g: Game) {
  for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
}
function setup() {
  const g = create(44, [0, 1, 2, 3]),
    o = ports(g, 0)[0],
    p = g.players[0];
  const queue = () => order(g, 0, { type: "build", kind: "scout", id: o.p });
  return { g, o, p, queue };
}
test("the capital ship limit covers every yard, staged escorts, governors and recovery", () => {
  const { g, o, p } = setup();
  const other = g.ports[1];
  Object.assign(other, { level: 2, owner: 0 });
  o.works = other.works = { drydock: 3, tavern: 1 };
  Object.assign(p, { gold: 5000, wood: 2000, crew: 500 });
  const queue = (id: number) =>
    order(g, 0, { type: "build", kind: "line", id });
  assert.throws(
    () =>
      order(g, 0, { type: "build", id: o.p, kind: "line", escorts: ["line"] }),
    /Only one/,
  );
  assert.equal(p.gold, 5000);
  queue(o.p);
  assert.throws(() => queue(other.p), /Only one/);
  other.governor = { floor: 0, kind: "line", quota: 3, reserve: 0 };
  o.yard![0].progress = o.yard![0].work;
  next(g);
  assert.equal(other.yard?.length ?? 0, 0);
  assert.throws(() => queue(other.p), /Only one/);
  const flagship = g.ships.pop()!;
  assert.equal(flagship.members[0].kind, "line");
  p.recovery = [{ fleet: flagship, ready: g.turn + 2 }];
  assert.throws(() => queue(other.p), /Only one/);
  delete p.recovery;
  queue(other.p);
});
test("a finished hull waits for the graduating class across a save and launches exactly once", () => {
  const { g, o, p, queue } = setup();
  p.crew = 0;
  const n = g.ships.length;
  queue();
  assert.equal(g.ships.length, n);
  next(g);
  next(g);
  const j = o.yard![0];
  assert.equal(waiting(g, o, j), "Needs 12 more crew");
  order(g, 0, { type: "recruit", id: o.p });
  assert.equal(p.crew, 0);
  const save: Game = JSON.parse(JSON.stringify(g));
  upgradeSave(save);
  next(save);
  assert.equal(save.ships.length, n);
  next(save);
  next(save);
  assert.equal(save.ships.length, n + 1);
  assert.equal(save.players[0].crew, 8);
  assert.equal(save.ports[0].training?.length, 0);
  assert.equal(save.ports[0].yard?.length, 0);
});
test("parallel production, real imports, development and shortages change work rates", () => {
  const { g, o, queue } = setup();
  o.stock = 110;
  const base = productivity(g, o);
  o.works = { drydock: 1, barracks: 1 };
  const better = productivity(g, o);
  assert.equal(better.yard, base.yard + 2);
  assert.equal(better.training, base.training + 3);
  o.imports = [{ turn: g.turn, from: 17, cargo: 0 }];
  assert.equal(network(g, o).partners, 0);
  o.imports = [
    { turn: g.turn, from: 17, cargo: 25 },
    { turn: g.turn, from: 18, cargo: 25 },
  ];
  assert.equal(network(g, o).score, 100);
  assert.equal(productivity(g, o).yard, better.yard + 4);
  g.turn += 5;
  assert.equal(network(g, o).cargo, 0);
  o.stock = 0;
  assert.equal(productivity(g, o).yard, better.yard - 4);
  queue();
  order(g, 0, { type: "recruit", id: o.p });
  const rate = productivity(g, o);
  next(g);
  assert.equal(o.yard![0].progress, rate.yard);
  assert.equal(o.training![0].progress, rate.training);
});
test("priority, cancellation, queue limits and overtime validate owner and stable job IDs", () => {
  const { g, o, p, queue } = setup();
  o.stock = 150;
  for (let n = 0; n < 5; n++) queue();
  const cost = p.gold;
  assert.throws(queue);
  assert.equal(p.gold, cost);
  const job = o.yard![4];
  const action = (type: string, seat = 0) =>
    order(g, seat, { type, id: o.p, target: job.id });
  assert.throws(() => action("rush"));
  assert.throws(() => action("priority", 1));
  action("priority");
  assert.equal(o.yard![0], job);
  action("rush");
  assert.equal(o.stock, 135);
  assert.throws(() => action("rush"));
  const value = refund(job);
  action("cancelJob");
  assert.equal(p.gold, cost - 50 + value.gold);
  assert.throws(() => action("cancelJob"));
  assert.equal(o.yard?.length, 4);
});
test("siege freezes private production and capture transfers damaged hulls but no sailors", () => {
  const g = create(7, [0, 1, 2, 3]),
    o = g.ports[1],
    s = g.ships[0];
  Object.assign(o, { owner: 1, level: 2, stock: 120 });
  upgradeSave(g);
  order(g, 1, { type: "build", id: o.p, kind: "frigate" });
  next(g);
  const job = o.yard![0],
    progress = job.progress;
  order(g, 1, { type: "recruit", id: o.p });
  s.p = o.p + 1;
  const view = perspective(g, 0).ports.find((v) => v.p === o.p)!;
  assert.equal(view.yard, undefined);
  assert.equal(view.training, undefined);
  order(g, 0, { type: "claim", id: s.id, target: o.p });
  next(g);
  assert.equal(job.progress, progress);
  assert.throws(() =>
    order(g, 1, { type: "cancelJob", id: o.p, target: job.id }),
  );
  next(g);
  next(g);
  assert.equal(o.owner, 0);
  assert.equal(job.progress, Math.floor(progress * 0.75));
  assert.equal(o.training, undefined);
});

test("governors count ships and crews in all queues, respect gold floors and stop on request", () => {
  const { g, p, o } = setup(),
    other = g.ports[1];
  Object.assign(other, { owner: 0, level: 2, pop: 80 });
  upgradeSave(g);
  const act = {
    type: "governor",
    id: o.p,
    kind: "trade" as const,
    reserve: 50,
    quota: 2,
    floor: 250,
  };
  assert.throws(() => order(g, 1, act));
  assert.throws(() => order(g, 0, { ...act, quota: -1 }));
  assert.throws(() => order(g, 0, { ...act, kind: "line" }));
  order(g, 0, act);
  order(g, 0, { ...act, id: other.p });
  p.crew = 50;
  p.gold = 0;
  next(g);
  assert.equal(o.yard?.length ?? 0, 0);
  p.gold = 1000;
  next(g);
  assert.equal(o.yard?.length, 1);
  assert.equal(o.training?.length, 1);
  assert.equal(other.yard, undefined);
  assert.equal(other.training, undefined);
  order(g, 0, { type: "governor", id: o.p, enabled: false });
  assert.equal(o.governor, undefined);
  assert.equal(o.yard?.length, 1);
});

test("training options validate before spending, and impressment has a lasting cost", () => {
  const { g, o, p } = setup();
  const act = { type: "recruit", id: o.p };
  const { gold } = p,
    { pop, happy } = o;
  assert.throws(() => order(g, 0, { ...act, course: "elite" }));
  assert.throws(() => order(g, 0, { ...act, course: "constructor" as never }));
  assert.equal(p.gold, gold);
  order(g, 0, { ...act, course: "pressed" });
  assert.equal(o.training![0].work, 8);
  assert.equal(o.happy, happy! - 15);
  order(g, 0, { type: "cancelJob", id: o.p, target: o.training![0].id });
  assert.equal(o.pop, pop);
  assert.equal(o.happy, happy! - 15);
  assert.equal(p.gold, gold);
});
test("veterans graduate into the crew pool and spend experience once per launch", () => {
  const { g, o, p, queue } = setup();
  o.works = { barracks: 1 };
  p.crew = 0;
  order(g, 0, { type: "recruit", id: o.p, course: "veteran" });
  queue();
  for (let n = 0; n < 8 && o.yard?.length; n++) next(g);
  assert.equal(g.ships.at(-1)!.members[0].xp, 60);
  assert.equal(p.crew, 8);
  assert.equal(p.veterans, 8);
  p.crew += 4;
  queue();
  for (let n = 0; n < 8 && o.yard?.length; n++) next(g);
  assert.equal(g.ships.at(-1)!.members[0].xp, 40);
  assert.equal(p.veterans, 0);
});
test("dedicated marine strength funds landings and assaults without crewing hulls", () => {
  const g = create(7, [0, 1, 2, 3]),
    o = g.ports[1],
    s = g.ships[0],
    p = g.players[0],
    base = ports(g, 0)[0];
  Object.assign(o, { owner: 1, level: 2, stock: 120 });
  upgradeSave(g);
  base.works = { barracks: 2 };
  p.crew = 0;
  order(g, 0, { type: "recruit", id: base.p, course: "marine" });
  order(g, 0, { type: "build", id: base.p, kind: "scout" });
  for (let n = 0; n < 8 && base.training?.length; n++) next(g);
  assert.equal(p.landing, 40);
  assert.equal(p.crew, 0);
  assert.equal(base.yard?.length, 1);
  s.p = o.p + 1;
  order(g, 0, { type: "claim", id: s.id, target: o.p });
  assert.equal(p.landing, 25);
  next(g);
  order(g, 0, { type: "assault", id: o.p });
  assert.equal(p.landing, 15);
  assert.equal(perspective(g, 1).players[0].landing, undefined);
});
