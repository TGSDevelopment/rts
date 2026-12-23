import { standings } from "./campaign.js";
import { viewSalvo } from "../combat/salvo.js";
import { sightRange } from "../fleet/refit.js";
import {
  type Game,
  type Fleet,
  type Port,
  dist,
  cell,
  col,
  row,
  W,
  H,
  ports,
  vessel,
} from "./world.js";
import { facade, portSight } from "../islands/colony.js";

export const radius = (s: Fleet) =>
  Math.max(...s.members.map(sightRange)) +
  (s.honors?.includes("survey") ? 1 : 0);
function scan(tiles: Set<number>, p: number, r: number) {
  for (let y = Math.max(0, row(p) - r); y <= Math.min(H - 1, row(p) + r); y++)
    for (
      let x = Math.max(0, col(p) - r);
      x <= Math.min(W - 1, col(p) + r);
      x++
    ) {
      const q = cell(x, y);
      if (dist(p, q) <= r) tiles.add(q);
    }
}
export function visible(g: Game, i: number) {
  const tiles = new Set<number>();
  for (const o of g.ports) if (o.owner === i) scan(tiles, o.p, portSight(o));
  for (const v of g.ships) if (v.owner === i) scan(tiles, v.p, radius(v));
  return tiles;
}
function record(g: Game, i: number, tiles: Set<number>) {
  const maps = (g.charts ??= {});
  const memory = (maps[i] ??= { known: [], islands: {}, journal: [] });
  memory.known = [...new Set([...memory.known, ...tiles])];
  for (const o of g.ports)
    if (tiles.has(o.p)) memory.islands[o.p] = facade(o, g.turn);
  return memory;
}
// A public survey charts one island. It grants no vision of fleets or adjacent water.
export function announceIsland(g: Game, o: Port, message: string) {
  const humans = g.players.flatMap((p, i) => (p.human ? [i] : []));
  for (const i of humans) record(g, i, new Set([o.p]));
  journal(g, "Turn " + g.turn + " · " + message, humans);
}
export function passage(g: Game, v: Fleet, path: number[]) {
  if (!g.players[v.owner].human || !path.length) return;
  const tiles = new Set<number>();
  for (const p of [v.p, ...path]) scan(tiles, p, radius(v));
  record(g, v.owner, tiles);
}
export function journal(g: Game, line: string, owners: number[]) {
  for (const i of new Set(owners)) {
    if (!g.players[i]?.human) continue;
    const m = g.charts?.[i] ?? record(g, i, visible(g, i));
    m.journal = [line, ...m.journal].slice(0, 60);
  }
}
export const fighting = (g: Game, i: number) =>
  !!g.duel?.ids.some((id) => vessel(g, id)?.owner === i);
export function perspective(g: Game, i: number): Game {
  const tiles = visible(g, i);
  const battle = fighting(g, i) ? g.duel : undefined;
  if (battle) for (const id of battle.ids) tiles.add(vessel(g, id)!.p);
  const memory = record(g, i, tiles);
  const islands: Port[] = [];
  for (const o of g.ports) {
    if (tiles.has(o.p)) {
      const port = o.owner === i ? o : facade(o);
      // Only the two belligerents see the siege. Never save it in chart memory.
      if (o.siege?.attacker === i) port.siege = { ...o.siege };
      islands.push(port);
    } else if (g.discovery?.p === o.p) islands.push(facade(o));
    else if (memory.islands[o.p]) islands.push(memory.islands[o.p]);
  }
  // Explicit allow-list. Seeds, private journals, queued encounters and other
  // captains' supply lines must never cross the wire.
  return {
    seed: 0,
    rules: g.rules,
    pacts: g.pacts?.filter((v) => !v.pending || v.from === i || v.to === i),
    practice: g.practice,
    standings: standings(g),
    storms: g.storms,
    discovery: g.discovery,
    whales: g.whales?.filter((p) => tiles.has(p)),
    turn: g.turn,
    next: 0,
    resolving: false,
    queue: [],
    winner: g.winner,
    players: g.players.map((p, j) =>
      i === j ? p : { human: p.human, done: p.done, gold: 0, wood: 0, crew: 0 },
    ),
    ports: islands,
    ships: g.ships
      .filter((v) => v.owner === i || tiles.has(v.p))
      .map((v) => {
        if (v.owner === i) return v;
        const trail: number[] = [];
        for (let j = v.trail.length - 1; j >= 0 && tiles.has(v.trail[j]); j--)
          trail.unshift(v.trail[j]);
        return {
          id: v.id,
          owner: v.owner,
          name: v.name,
          members: v.members.map(
            ({ kind, hp, xp, tech, name, captain, admiral }) => ({
              name,
              captain,
              admiral,
              kind,
              hp,
              xp,
              tech,
            }),
          ),
          p: v.p,
          steps: v.steps,
          trail,
          mp: 0,
          food: v.food ? 1 : 0,
        };
      }),
    sight: {
      clear: [...tiles],
      known: memory.known,
      counts: g.players.map((_, j) => ports(g, j).length),
    },
    log: memory.journal,
    duel: battle
      ? {
          ids: battle.ids,
          fast: battle.fast,
          deadline: battle.deadline,
          live: battle.live,
          salvo:
            battle.salvo &&
            viewSalvo(
              battle.salvo,
              battle.ids.findIndex((id) => vessel(g, id)?.owner === i),
            ),
        }
      : undefined,
    reports: g.reports
      ?.filter((r) => r.sides.some((side) => side.owner === i))
      .slice(0, 5),
    paused: !!g.duel && !battle,
    result: g.result?.audience?.includes(i) ? g.result : undefined,
  };
}
