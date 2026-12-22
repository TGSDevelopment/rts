import { type Fleet, type Kind, type Order, maxHull } from "../core/world.js";
import type { ShipOutcome } from "./reports.js";

export const reefs = [10, 22, 41, 53];
export const squares = Array.from({ length: 64 }, (_, n) => n);
export const coordinate = (p: number) =>
  "ABCDEFGH"[p % 8] + (1 + Math.floor(p / 8));
const valid = (p: number) =>
  Number.isInteger(p) && p >= 0 && p < 64 && !reefs.includes(p);
export const nearby = (p: number, q: number) =>
  Math.abs((p % 8) - (q % 8)) <= 1 && Math.abs((p >> 3) - (q >> 3)) <= 1;
type Strike = { cell: number; hit: boolean; sunk?: Kind; wreck?: number[] };
type Chart = {
  layout: number[][];
  ready: boolean;
  shots: Strike[];
  scans: { cell: number; count: number }[];
  flares: number;
  ships: ShipOutcome[];
};
export type Salvo = {
  boards: Chart[];
  turn: number;
  first: number;
  left: number;
  round: number;
};

export function viewSalvo(b: Salvo, side: number): Salvo {
  return {
    ...b,
    boards: b.boards.map((v, i) =>
      i === side
        ? v
        : {
            ready: v.ready,
            layout: [],
            shots: v.shots,
            scans: [],
            flares: v.flares,
            ships: [],
          },
    ),
  };
}

export function placement(
  layout: number[][],
  slot: number,
  p: number,
  vertical: boolean,
) {
  if (!valid(p)) return;
  const cells = layout[slot].map((_, j) => p + j * (vertical ? 8 : 1));
  if (
    cells.every(
      (q) =>
        valid(q) &&
        (vertical || q >> 3 === p >> 3) &&
        layout.every((h, i) => i === slot || !h.includes(q)),
    )
  )
    return cells;
}
function choose<T>(options: T[]) {
  return options[Math.floor(Math.random() * options.length)];
}
function scatter(layout: number[][]) {
  // Backtrack if random placements leave the last ship without a berth.
  const next = layout.map((h) => h.map(() => -1));
  function arrange(i: number): boolean {
    if (i === layout.length) return true;
    const options = squares
      .flatMap((p) => [false, true].map((v) => placement(next, i, p, v)))
      .filter((h) => !!h);
    while (options.length) {
      next[i] = options.splice(
        Math.floor(Math.random() * options.length),
        1,
      )[0]!;
      if (arrange(i + 1)) return true;
      next[i] = layout[i].map(() => -1);
    }
    return false;
  }
  if (!arrange(0)) throw Error("No safe anchorage.");
  return next;
}
export function startSalvo(ships: Fleet[], human: boolean[]): Salvo {
  const size = ships.map((s) => s.members.length);
  const first = size[1] < size[0] ? 1 : 0;
  return {
    first,
    turn: -1,
    left: 0,
    round: 0,
    boards: ships.map((s, i) => ({
      layout: scatter(
        s.members.map((h) => {
          const length = {
            scout: 2,
            brig: 3,
            frigate: 4,
            line: 5,
            supply: 3,
            trade: 3,
          }[h.kind];
          return Array(
            Math.max(1, Math.ceil((length * h.hp) / maxHull(h))),
          ).fill(0);
        }),
      ),
      ready: !human[i],
      shots: [],
      scans: [],
      flares: size[i] < size[1] ? 3 : 2,
      ships: s.members.map((h) => ({
        kind: h.kind,
        name: h.name,
        captain: h.captain,
        serial: h.serial,
        start: h.hp,
        end: h.hp,
        shots: 0,
        hits: 0,
        damage: 0,
      })),
    })),
  };
}
const afloat = (v: Chart) => v.ships.filter((h) => h.end > 0);
function initiative(b: Salvo, side: number) {
  b.turn = side;
  if (side === b.first) b.round++;
  b.left = afloat(b.boards[side]).length >= 3 ? 3 : 2;
}
function fire(b: Salvo, p: number, scan: boolean) {
  const me = b.boards[b.turn],
    enemy = b.boards[1 - b.turn];
  if (!valid(p)) throw Error("Choose open water.");
  const tried = (q: number) => me.shots.some((s) => s.cell === q);
  if (scan) {
    if (!me.flares || me.scans.some((s) => s.cell === p))
      throw Error("Flare unavailable.");
    me.flares--;
    me.scans.push({
      cell: p,
      count: enemy.layout.flat().filter((q) => nearby(p, q) && !tried(q))
        .length,
    });
  } else {
    if (tried(p)) throw Error("Already fired here.");
    const shooters = afloat(me),
      gunner = shooters[me.shots.length % shooters.length];
    gunner.shots++;
    const i = enemy.layout.findIndex((h) => h.includes(p));
    const strike: Strike = { cell: p, hit: i >= 0 };
    me.shots.push(strike);
    if (i >= 0) {
      const h = enemy.ships[i],
        cells = enemy.layout[i];
      const hp = Math.ceil(
        (h.start * cells.filter((q) => !tried(q)).length) / cells.length,
      );
      gunner.damage += h.end - hp;
      gunner.hits++;
      for (const flare of me.scans) if (nearby(p, flare.cell)) flare.count--;
      h.end = hp;
      if (!hp) {
        strike.sunk = h.kind;
        strike.wreck = cells;
        if (!afloat(enemy).length) return b.turn;
      }
    }
  }
  if (!--b.left) initiative(b, 1 - b.turn);
}

// Choose from the same information a human gunner has, including old flare counts.
function autoShot(me: Chart) {
  const wrecks = me.shots.flatMap((s) => s.wreck ?? []);
  const hits = me.shots.filter((s) => s.hit && !wrecks.includes(s.cell));
  const options = squares.filter(
    (p) => valid(p) && !me.shots.some((s) => s.cell === p),
  );
  const hunt = options.filter((q) =>
    hits.some(
      ({ cell: p }) => nearby(p, q) && (p % 8 === q % 8 || p >> 3 === q >> 3),
    ),
  );
  if (hunt.length) return { p: choose(hunt), scan: false };
  const lit = options.filter((q) =>
    me.scans.some((s) => s.count && nearby(q, s.cell)),
  );
  if (lit.length) return { p: choose(lit), scan: false };
  const dark = options.filter((q) => !me.scans.some((s) => nearby(q, s.cell)));
  if (me.flares && dark.length >= 9) return { p: choose(dark), scan: true };
  return { p: choose(dark.length ? dark : options), scan: false };
}

export function playSalvo(b: Salvo, human: boolean[], side: number, a?: Order) {
  // An absent order advances an expired multiplayer clock.
  if (b.turn === -1) {
    if (!a) for (const v of b.boards) v.ready = true;
    else {
      const me = b.boards[side];
      if (me.ready) throw Error("Already deployed.");
      if (a.type === "scatter") me.layout = scatter(me.layout);
      else if (a.type === "ready") me.ready = true;
      else if (a.type === "place") {
        const slot = a.id!;
        if (
          !Number.isInteger(slot) ||
          !me.layout[slot] ||
          typeof a.enabled !== "boolean"
        )
          throw Error("Select a ship.");
        const cells = placement(me.layout, slot, a.target!, a.enabled);
        if (!cells)
          throw Error("Keep ships in open water and clear of each other.");
        me.layout[slot] = cells;
      } else throw Error("Deploy your ships first.");
    }
    if (!b.boards.every((v) => v.ready)) return;
    initiative(b, b.first);
  } else if (a) {
    if (b.turn !== side || (a.type !== "fire" && a.type !== "flare"))
      throw Error("Wait for your salvo.");
    const winner = fire(b, a.target!, a.type === "flare");
    if (winner !== undefined) return winner;
  } else {
    // Finish only the idle captain's current turn.
    human = [...human];
    human[b.turn] = false;
  }
  while (!human[b.turn]) {
    const { p, scan } = autoShot(b.boards[b.turn]);
    const winner = fire(b, p, scan);
    if (winner !== undefined) return winner;
  }
}
