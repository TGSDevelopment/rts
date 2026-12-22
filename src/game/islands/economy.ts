import {
  type Kind,
  type Player,
  type Game,
  type Fleet,
  fleet,
  openPorts,
  specs,
} from "../core/world.js";
import { income, level } from "./colony.js";
export type Accounts = {
  iron: number;
  powder: number;
  arrears: number;
  history: {
    turn: number;
    gold: number;
    iron: number;
    powder: number;
    upkeep: number;
    arrears: number;
  }[];
};
const metal: Record<Kind, number> = {
  trade: 2,
  scout: 2,
  supply: 3,
  brig: 6,
  frigate: 12,
  line: 22,
};
export const ironFor = (p: Player, list: Kind[]) =>
  p.accounts ? list.reduce((n, k) => n + metal[k], 0) : 0;
export const powderFor = (s: Fleet) =>
  Math.max(
    1,
    s.members.reduce(
      (n, h) => n + (h.kind === "line" ? 3 : h.kind === "frigate" ? 2 : 1),
      0,
    ),
  );
export function payPowder(p: Player, s: Fleet) {
  if (!p.accounts) return;
  const n = powderFor(s);
  if (p.accounts.powder < n)
    throw Error("Not enough powder. Buy a shipment at the Admiralty.");
  p.accounts.powder -= n;
}
export function budget(g: Game, i: number) {
  const active = openPorts(g, i);
  const ships = fleet(g, i).flatMap((s) => s.members);
  const wages = Math.ceil(
    ships.reduce((n, h) => n + specs[h.kind].crew, 0) / 30,
  );
  const officers = ships.filter((h) => h.captain).length * 2;
  const maintenance = ships.reduce(
    (n, h) => n + (h.kind === "line" ? 4 : h.kind === "frigate" ? 2 : 1),
    0,
  );
  const upkeep = g.players[i].accounts ? wages + officers + maintenance : 0;
  const dues = income(g, i).gold;
  const iron = active.reduce(
    (n, o) =>
      n + o.level + level(o, "drydock") + (o.specialty === "arsenal" ? 2 : 0),
    0,
  );
  const powder = active.reduce(
    (n, o) =>
      n + 1 + level(o, "barracks") + (o.specialty === "fortress" ? 2 : 0),
    0,
  );
  return {
    wages,
    officers,
    maintenance,
    upkeep,
    dues,
    net: dues - upkeep,
    iron,
    powder,
  };
}
export function closeBooks(g: Game, i: number) {
  const p = g.players[i],
    a = p.accounts;
  if (!a) return;
  const b = budget(g, i);
  a.iron += b.iron;
  a.powder += b.powder;
  const due = b.upkeep + a.arrears;
  a.arrears = Math.max(0, due - p.gold);
  p.gold = Math.max(0, p.gold - due);
  a.history.unshift({
    turn: g.turn,
    gold: p.gold,
    iron: a.iron,
    powder: a.powder,
    upkeep: b.upkeep,
    arrears: a.arrears,
  });
  a.history.length = Math.min(a.history.length, 30);
}
export function purchase(g: Game, i: number, key: string) {
  const p = g.players[i],
    a = p.accounts;
  if (!a || !openPorts(g, i).length || !["iron", "powder"].includes(key))
    throw Error("No open supplier.");
  if (p.gold < 60) throw Error("A shipment costs 60 gold.");
  p.gold -= 60;
  if (key === "iron") a.iron += 10;
  else a.powder += 10;
}
