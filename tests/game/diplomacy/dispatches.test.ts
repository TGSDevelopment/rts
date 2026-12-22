import { test } from "node:test";
import assert from "node:assert/strict";
import { create, order, upgradeSave } from "../../../src/game/core/engine.js";
import { dispatchTurn } from "../../../src/game/diplomacy/dispatches.js";
import { perspective } from "../../../src/game/core/sight.js";
import type { Game } from "../../../src/game/core/world.js";
test("a funded dispatch survives a save and settles only once, privately", () => {
  const g = create(83, [0, 1, 2, 3], { weather: "calm" });
  for (let n = 0; n < 3; n++)
    for (let i = 0; i < 4; i++) order(g, i, { type: "end" });
  const p = g.players[0];
  assert.equal(p.dispatch?.kind, "survey");
  const action = { type: "respond", id: 4, enabled: true };
  const cash = p.gold;
  order(g, 0, action);
  assert.equal(p.gold, cash - 35);
  assert.throws(() => order(g, 0, action));
  assert.equal(perspective(g, 1).players[0].dispatch, undefined);
  const save: Game = JSON.parse(JSON.stringify(g));
  upgradeSave(save);
  save.turn = 7;
  dispatchTurn(save, 0);
  assert.equal(save.players[0].gold, cash + 55);
  assert.equal(save.players[0].chronicle?.length, 2);
  dispatchTurn(save, 0);
  assert.equal(save.players[0].gold, cash + 55);
  assert.equal(perspective(save, 1).players[0].chronicle, undefined);
});
test("convoy insurance requires a delivery after acceptance and a port under your control", () => {
  for (const result of ["prior", "new", "lost"]) {
    const g = create(53, [0], { weather: "calm" }),
      p = g.players[0],
      o = g.ports[0];
    g.turn = 4;
    o.imports = [{ turn: 3, cargo: 15, from: 1 }];
    dispatchTurn(g, 0);
    assert.equal(p.dispatch?.kind, "convoy");
    const cash = p.gold;
    order(g, 0, { type: "respond", enabled: true, id: 4 });
    if (result !== "prior") o.imports.push({ turn: 5, cargo: 20, from: 1 });
    if (result === "lost") o.owner = 1;
    g.turn = 7;
    dispatchTurn(g, 0);
    assert.equal(p.gold, cash - 50 + (result === "new" ? 165 : 0));
  }
});
test("disabled dispatches never open", () => {
  const g = create(22, [0], { events: "off" });
  g.turn = 4;
  dispatchTurn(g, 0);
  assert.equal(g.players[0].dispatch, undefined);
});
