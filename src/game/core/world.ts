import { bonus, flag, type Admiral, type Officer } from "../fleet/captains.js";
import type { BattleReport, OddsPoint } from "../combat/reports.js";
import type {
  Coast,
  Site,
  Voyage,
  Charter,
  Specialty,
} from "../islands/strategy.js";
import { type Tech, effect } from "../fleet/refit.js";
export const W = 80,
  H = 56;
export const factions = [
  {
    name: "Blackwake Corsairs",
    home: "Blackwater Cove",
    color: "#49e1c5",
    perk: "Gain 25 extra gold per victory",
  },
  {
    name: "British Empire",
    home: "Port Victoria",
    color: "#ff645b",
    perk: "Warships cost 30 less gold",
  },
  {
    name: "Sunfall Raiders",
    home: "Sunfall Bay",
    color: "#ffb83f",
    perk: "Harvest 2 extra timber per base",
  },
  {
    name: "Violet Company",
    home: "Raven's Rest",
    color: "#c09aff",
    perk: "Trade deliveries earn 25 extra gold",
  },
];
export const specs = {
  brig: {
    name: "Brigantine",
    speed: 5,
    burn: 3,
    hp: 100,
    power: 26,
    cap: 60,
    crew: 30,
    gold: 160,
    wood: 40,
  },
  scout: {
    name: "Scout sloop",
    speed: 7,
    burn: 1,
    hp: 64,
    power: 15,
    cap: 60,
    crew: 12,
    gold: 75,
    wood: 20,
  },
  frigate: {
    name: "Frigate",
    speed: 5,
    burn: 5,
    hp: 140,
    power: 36,
    cap: 65,
    crew: 55,
    gold: 260,
    wood: 65,
  },
  line: {
    name: "Ship of the line",
    speed: 4,
    burn: 8,
    hp: 245,
    power: 62,
    cap: 80,
    crew: 85,
    gold: 430,
    wood: 110,
  },
  supply: {
    name: "Supply ship",
    speed: 6,
    burn: 2,
    hp: 85,
    power: 10,
    cap: 170,
    crew: 18,
    gold: 105,
    wood: 25,
  },
  trade: {
    name: "Merchant",
    speed: 6,
    burn: 2,
    hp: 74,
    power: 12,
    cap: 80,
    crew: 16,
    gold: 90,
    wood: 22,
  },
};
export type Kind = keyof typeof specs;
export type Pos = { x: number; y: number };
export type Hull = {
  admiral?: Admiral;
  name?: string;
  captain?: Officer;
  kind: Kind;
  hp: number;
  xp: number;
  serial?: number;
  tech?: Tech[];
  service?: Service;
};
export type Service = {
  drills?: number;
  discoveries?: { turn: number; island: string }[];
  battles?: {
    turn: number;
    opponent: string;
    captain?: Officer;
    admiral?: Admiral;
    hp: number;
    fate: "Victory" | "Retreated" | "Rescued";
    damage: number;
  }[];
  stormTurns?: number;
  stormLoss?: number;
  sailed: number;
  wins: number;
  shots: number;
  hits: number;
  damage: number;
};
export const emptyService = (): Service => ({
  sailed: 0,
  wins: 0,
  shots: 0,
  hits: 0,
  damage: 0,
});
export const register = (g: Game, h: Hull) => {
  if (h.serial === undefined) h.serial = g.registry = (g.registry ?? 0) + 1;
  return h;
};
export type FleetSample = {
  turn: number;
  hp: number;
  max: number;
  food: number;
  cap: number;
  power: number;
};
export function sample(s: Fleet, turn: number): FleetSample {
  const { hp, max, power, cap } = stats(s);
  return { turn, hp, max, power, cap, food: s.food };
}
export const LIMIT = 5;
export const hull = (kind: Kind): Hull => ({ kind, hp: specs[kind].hp, xp: 0 });
export type Fleet = {
  navy?: number;
  id: number;
  p: number;
  owner: number;
  name: string;
  members: Hull[];
  mp: number;
  food: number;
  history?: FleetSample[];
  voyage?: Voyage;
  honors?: Charter[];
  steps: number;
  trail: number[];
  route?: { from: number; to: number; cargo: number };
  escort?: number;
  training?: boolean;
  explore?: boolean;
  restock?: number;
  shuttle?: {
    target: number;
    slot?: number;
    harbor?: number;
    leg: "wait" | "load" | "return";
  };
  autoNote?: string;
};
export type Work =
  | "market"
  | "plantation"
  | "sawmill"
  | "drydock"
  | "tavern"
  | "barracks"
  | "fort"
  | "cottages"
  | "lighthouse";
// One row of a port's turn-by-turn ledger, recorded as each turn resolves.
export type Census = {
  turn: number;
  pop: number;
  housing?: number;
  happy: number;
  morale: number;
  gold: number;
  wood: number;
  food: number;
  upkeep: number;
  stock: number;
  repaired: number;
};
export type Course = "pressed" | "veteran" | "marine" | "elite";
export type Project = {
  course?: Course;
  iron?: number;
  id: number;
  progress: number;
  work: number;
  gold: number;
  wood: number;
  crew: number;
  // A training order has no hulls. Commissions remember the preferred fleet.
  kinds?: Kind[];
  fleet?: number;
};
export type Port = {
  yard?: Project[];
  training?: Project[];
  governor?: { reserve: number; kind: Kind; quota: number; floor: number };
  lastJob?: number;
  overtime?: number;
  imports?: { turn: number; from: number; cargo: number }[];
  seen?: number;
  // Only the public rank is shared with other captains.
  reportedRank?: number;
  p: number;
  name: string;
  owner: number;
  level: number;
  stock: number;
  art: number;
  site?: Site;
  surveyed?: boolean;
  specialty?: Specialty;
  redesigned?: number;
  coast?: Partial<Record<Coast, number>>;
  breach?: number;
  silenced?: number;
  siege?: {
    attacker: number;
    fleet: number;
    progress: number;
    goal: number;
    rallied: boolean;
    assault: boolean;
    gold: number;
    wood: number;
  };
  // Colony state. Only the owner receives these; rivals see the fort alone.
  works?: Partial<Record<Work, number>>;
  pop?: number;
  happy?: number;
  morale?: number;
  taken?: number;
  drafted?: number;
  history?: Census[];
};
export type Navy = { id: number; name: string; admiral?: Admiral };
export type Player = {
  navies?: Navy[];
  recovery?: { fleet: Fleet; ready: number }[];
  accounts?: import("../islands/economy.js").Accounts;
  dispatch?: import("../diplomacy/dispatches.js").Dispatch;
  chronicle?: { turn: number; text: string }[];
  research?: import("../fleet/research.js").Research;
  delivered?: number;
  victories?: number;
  gold: number;
  wood: number;
  crew: number;
  veterans?: number; // Included in crew. Used first at launch.
  landing?: number; // Dedicated landing strength, separate from crew.
  done: boolean;
  human: boolean;
};
export type Duel = {
  ids: number[];
  fast: number[];
  deadline: number;
  live?: Arena;
  salvo?: import("../combat/salvo.js").Salvo;
  track?: OddsPoint[];
};
export type Formation = "line" | "column" | "wedge" | "preserve";
export type Fighter = Pos &
  Hull & {
    side: number;
    slot: number;
    heading: number;
    speed: number;
    reload: number;
    portReload?: number;
    flagship?: boolean;
    auto?: "guard" | "engage";
    chain?: boolean;
    rigging?: number;
    boost: number;
    heal: boolean;
    course: Pos[];
    face?: number;
    sankAt?: number;
    target?: number;
    hold: boolean;
    vx: number;
    vy: number;
  };
export type Shot = Pos & {
  heading?: number;
  from: number;
  time: number;
  duration: number;
  start: Pos;
  chain?: boolean;
  damage: number;
};
export type Ground = "shoal" | "mist" | "current";
export type Bank = Pos & { kind: Ground; radius: number; direction: number };
export type Arena = {
  banks?: Bank[];
  fog?: boolean;
  wind?: number;
  units: Fighter[];
  shots: Shot[];
  time: number;
  fx: (Pos & { t: number; hit: boolean; volley?: Shot })[];
};
type Survey = {
  known: number[];
  islands: Record<number, Port>;
  journal: string[];
};
export type Storm = {
  p: number;
  radius: number;
  starts: number;
  ends: number;
  track?: number[];
};
export type Game = {
  pacts?: import("../diplomacy/diplomacy.js").Pact[];
  practice?: { wind?: number; fog: boolean; waters?: Ground | "open" };
  rules?: import("./campaign.js").Rules;
  standings?: number[];
  storms?: Storm[];
  whales?: number[];
  discovery?: {
    p: number;
    announced: number;
    until: number;
    find: "bullion" | "wreck" | "cache";
  };
  reports?: BattleReport[];
  registry?: number;
  charts?: Record<number, Survey>;
  sight?: { known: number[]; clear: number[]; counts: number[] };
  paused?: boolean;
  seed: number;
  turn: number;
  ships: Fleet[];
  ports: Port[];
  players: Player[];
  next: number;
  log: string[];
  duel?: Duel;
  queue: number[][];
  resolving: boolean;
  winner?: number;
  result?: { title: string; detail: string; id: number; audience?: number[] };
};
export type Order = {
  admiral?: Admiral;
  course?: Course;
  study?: import("../fleet/research.js").Study;
  doctrine?: import("../fleet/research.js").Doctrine;
  name?: string;
  captain?: Officer | null;
  type: string;
  enabled?: boolean;
  threshold?: number;
  reserve?: number;
  quota?: number;
  floor?: number;
  id?: number;
  target?: number;
  kind?: Kind;
  escorts?: Kind[];
  work?: Work;
  specialty?: Specialty;
  coast?: Coast;
  charter?: Charter;
  tech?: Tech;
  serial?: number;
  heading?: number;
  units?: number[];
  formation?: Formation;
  append?: boolean;
  x?: number;
  y?: number;
};
export const cell = (x: number, y: number) => x + y * W;
export const col = (p: number) => p % W,
  row = (p: number) => Math.floor(p / W);
const axis = (p: number) => col(p) - Math.floor(row(p) / 2);
export function dist(p: number, q: number) {
  const a = axis(p) - axis(q),
    b = row(p) - row(q);
  return Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b));
}
export function near(p: number) {
  const x = col(p),
    y = row(p),
    a = y % 2;
  return [
    [x - 1, y],
    [x + 1, y],
    [x + a - 1, y - 1],
    [x + a, y - 1],
    [x + a - 1, y + 1],
    [x + a, y + 1],
  ]
    .filter(([i, j]) => i >= 0 && i < W && j >= 0 && j < H)
    .map(([i, j]) => cell(i, j));
}
export const land = (g: Game, p: number) => g.ports.find((o) => o.p === p);
export const vessel = (g: Game, id?: number) =>
  g.ships.find((s) => s.id === id);
export const at = (g: Game, p: number) => g.ships.find((s) => s.p === p);
export const ports = (g: Game, i: number) =>
  g.ports.filter((o) => o.owner === i);
export const openPorts = (g: Game, i: number) =>
  ports(g, i).filter((o) => !o.siege);
export const besieging = (g: Game, s: Fleet) =>
  g.ports.find((o) => o.siege?.fleet === s.id);
export const blockaded = (g: Game, r: NonNullable<Fleet["route"]>) =>
  !!(land(g, r.from)?.siege || land(g, r.to)?.siege);
export const relief = (g: Game, o: Port) =>
  g.ships.some(
    (s) => s.owner === o.owner && warship(s) && dist(s.p, o.p) === 1,
  );
export const fleet = (g: Game, i: number) =>
  g.ships.filter((s) => s.owner === i);
export const consumption = (h: Hull) =>
  Math.max(
    1,
    specs[h.kind].burn + effect(h, "ration") - bonus(h).ration - flag(h).ration,
  );
export function stats(s: Pick<Fleet, "members">) {
  const t = {
    hp: 0,
    max: 0,
    power: 0,
    crew: 0,
    cap: 0,
    burn: 0,
    speed: Infinity,
  };
  for (const h of s.members) {
    const k = specs[h.kind];
    t.hp += h.hp;
    t.max += maxHull(h);
    t.power += power(h);
    t.crew += k.crew;
    t.burn += consumption(h);
    t.cap += capacity(h);
    t.speed = Math.min(t.speed, campaignSpeed(h));
  }
  t.speed = Math.max(1, t.speed - s.members.length + 1);
  return t;
}
export const maxHull = (h: Hull) => specs[h.kind].hp + effect(h, "hull");
export const capacity = (h: Hull) => specs[h.kind].cap + effect(h, "stores");
export const campaignSpeed = (h: Hull) =>
  specs[h.kind].speed + effect(h, "move") + bonus(h).speed + flag(h).speed;
export const reach = (h: Hull) =>
  (h.kind === "line"
    ? 375
    : h.kind === "frigate"
      ? 340
      : h.kind === "brig"
        ? 305
        : 260) +
  effect(h, "range") +
  bonus(h).reach;
export const reloadTime = (h: Hull) =>
  ((h.kind === "scout"
    ? 62
    : h.kind === "frigate"
      ? 98
      : h.kind === "line"
        ? 118
        : 82) +
    10 * effect(h, "reload") -
    10 * bonus(h).reload) /
  10;
export const sailingSpeed = (h: Hull) =>
  specs[h.kind].speed * 6 +
  (h.kind === "frigate" || h.kind === "line" ? 0 : 8) +
  effect(h, "speed");
export const turnRate = (h: Hull) =>
  specs[h.kind].speed * 0.13 +
  0.18 +
  ((effect(h, "turn") + bonus(h).turn) * Math.PI) / 180;
export const volley = (h: Hull, bonus = 1) =>
  Math.round(power(h) * 0.61 * bonus);
export const power = (h: Hull) =>
  specs[h.kind].power +
  bonus(h).power +
  flag(h).power +
  effect(h, "power") +
  Math.min(12, Math.floor(h.xp / 20));
export const has = (s: Fleet, k: Kind) => s.members.some((h) => h.kind === k);
export const warship = (s: Fleet) =>
  s.members.some((h) => h.kind !== "supply" && h.kind !== "trade");
export const rating = (s: Fleet) => stats(s).power;
export const price = (i: number, k: Kind) =>
  specs[k].gold - (i === 1 && ["brig", "frigate", "line"].includes(k) ? 30 : 0);
export const canMove = (s: Fleet) =>
  s.route || s.escort || s.shuttle
    ? 0
    : Math.min(s.mp, Math.floor(s.food / stats(s).burn));
const sightCache = new WeakMap<Game, Set<number>>();
export function clearWater(g: Game) {
  if (!g.sight) return undefined;
  if (!sightCache.has(g)) sightCache.set(g, new Set(g.sight.clear));
  return sightCache.get(g);
}
export function weatherAt(g: Game, p: number) {
  return g.storms?.find(
    (storm) => storm.ends >= g.turn && dist(p, storm.p) <= storm.radius,
  );
}
export function rough(g: Game, p: number) {
  const storm = weatherAt(g, p);
  return !!storm && storm.starts <= g.turn;
}
// A last unpaired movement point can still buy a hex. Otherwise a one-move
// formation could never reach shelter. Supplies still burn per hex sailed.
const stepCost = (g: Game, p: number, q: number) =>
  rough(g, p) || rough(g, q) ? 2 : 1;
export function sailingCost(g: Game, from: number, path: number[]) {
  if (!g.storms?.length) return path.length;
  let mp = 0;
  for (const q of path) {
    mp += stepCost(g, from, q);
    from = q;
  }
  return mp;
}
export function sailingLeg(g: Game, s: Fleet, path: number[]) {
  let mp = s.mp,
    from = s.p,
    n = 0;
  while (mp > 0 && n < path.length) {
    const to = path[n++];
    mp -= stepCost(g, from, to);
    from = to;
  }
  return path.slice(0, n);
}
export function paths(
  g: Game,
  s: Fleet,
  limit = canMove(s),
  clear = clearWater(g),
  planning = false,
) {
  const blocked = new Set([...g.ports, ...g.ships].map((o) => o.p));
  const result = new Map<number, number[]>([[s.p, []]]);
  const weather =
    !planning &&
    g.storms?.some(
      (b) =>
        b.starts <= g.turn &&
        b.ends >= g.turn &&
        dist(s.p, b.p) <= limit + b.radius,
    );
  for (const [p, path] of result) {
    if (path.length >= limit || (weather && sailingCost(g, s.p, path) >= s.mp))
      continue;
    for (const q of near(p))
      if ((!clear || clear.has(q)) && !blocked.has(q)) {
        const prior = result.get(q);
        if (
          !prior ||
          (weather &&
            prior.length === path.length + 1 &&
            sailingCost(g, s.p, [...path, q]) < sailingCost(g, s.p, prior))
        )
          result.set(q, [...path, q]);
      }
  }
  return result;
}
// A route avoids land even when the convoy has to detour around another fleet.
export function tradeLane(
  g: Game,
  from: number,
  to: number,
  traffic = false,
): number[] {
  const blocked = new Set(g.ports.map((o) => o.p));
  if (traffic) for (const s of g.ships) blocked.add(s.p);
  const prev = new Map([[from, -1]]);
  for (const [p] of prev) {
    if (dist(p, to) === 1) {
      const path = [];
      for (let q = p; q !== from; q = prev.get(q)!) path.unshift(q);
      return path;
    }
    for (const q of near(p))
      if (!blocked.has(q) && !prev.has(q)) prev.set(q, p);
  }
  return [];
}
export function approach(g: Game, s: Fleet, p: number, clear = clearWater(g)) {
  let best: number[] | undefined;
  for (const [q, path] of paths(g, s, canMove(s), clear))
    if (
      dist(q, p) === 1 &&
      (!best || sailingCost(g, s.p, path) < sailingCost(g, s.p, best))
    )
      best = path;
  return best;
}
export function odds(a: Fleet, b: Fleet) {
  const weight = (s: Fleet) =>
    s.members.reduce((n, h) => n + h.hp * power(h), 0) * (s.food ? 1 : 0.6);
  return Math.round((100 * weight(a)) / (weight(a) + weight(b)));
}
export const guard = (g: Game, s: Fleet) =>
  g.ships.find((v) => v.escort === s.id && dist(v.p, s.p) <= 1) ?? s;
export const defended = (g: Game, o: Port) =>
  g.ships.some((s) => s.owner === o.owner && dist(s.p, o.p) <= 1);
export const sumStock = (g: Game, i: number) =>
  ports(g, i).reduce((n, o) => n + o.stock, 0);
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const homes = [
  [16, 14],
  [62, 40],
  [62, 14],
  [16, 40],
];
export function launch(
  g: Game,
  i: number,
  p: number,
  kind: Kind,
  name?: string,
  escorts: Kind[] = [],
) {
  const id = g.next++,
    members = [kind, ...escorts].map((k) => register(g, hull(k)));
  const ship: Fleet = {
    id,
    p,
    owner: i,
    members,
    steps: 0,
    trail: [],
    name:
      name ??
      [
        "Tempest",
        "Kingfisher",
        "Horizon",
        "Fortune",
        "Paladin",
        "Jackal",
        "Venture",
        "Marlin",
      ][id % 8] +
        " " +
        id,
    food: 0,
    mp: 0,
  };
  const t = stats(ship);
  ship.mp = t.speed;
  ship.food = t.cap;
  g.ships.push(ship);
  return ship;
}
export function create(seed: number, humans: number[], spacing = 5): Game {
  const random = rng(seed);
  const g: Game = {
    seed,
    turn: 1,
    players: factions.map((_, i) => ({
      gold: 1250,
      wood: 320,
      crew: 120,
      human: humans.includes(i),
      done: false,
    })),
    ports: [],
    ships: [],
    next: 1,
    log: [],
    queue: [],
    resolving: false,
  };
  const sites: Site[] = [
    "timber",
    "orchard",
    "reef",
    "silver",
    "spires",
    "mangrove",
    "lagoon",
    "salt",
  ];
  function island(
    p: number,
    name: string,
    owner = -1,
    level = 0,
    art = random() > 0.48 ? 1 : 2,
  ) {
    g.ports.push({
      p,
      name,
      owner,
      level,
      stock: level * 90,
      art,
      site: owner >= 0 ? "cove" : sites[g.ports.length % 4],
    });
  }
  homes.forEach(([x, y], i) => {
    const b = (dx: number, dy: number) => cell(x + dx, y + dy);
    island(b(-3, -1), factions[i].home, i, 2, 0);
    island(
      b(1, -3),
      ["Whisper Cay", "Long Key", "White Sands", "Storm Cay"][i],
      -1,
      0,
      1,
    );
    island(
      b(2, 2),
      ["Palm Key", "Sandy Cay", "Pearl Key", "Shark Bay"][i],
      -1,
      0,
      2,
    );
    island(
      b(-5, 2),
      ["Skull Rock", "Cape Joy", "Turtle Cay", "Ruby Isle"][i],
      -1,
      0,
      1,
    );
    launch(
      g,
      i,
      b(0, 0),
      "brig",
      ["The Black Viper", "HMS Sovereign", "Red Tempest", "The Nightjar"][i],
      ["brig", "scout"],
    );
    launch(g, i, b(-1, 2), "scout", "Windrunner");
    launch(g, i, b(-3, 1), "supply", "Providence");
    launch(g, i, b(-4, -1), "trade", "Golden Gull");
    launch(
      g,
      (i + 1) % 4,
      b(3, 0),
      "brig",
      ["HMS Resolute", "Blood Moon", "Wraith", "Blackthorn"][i],
      ["brig", "scout"],
    );
  });
  const prefixes = [
    "Amber",
    "Twin",
    "Siren",
    "Jade",
    "Drift",
    "Moon",
    "Salt",
    "Castaway",
    "Tortuga",
    "Royal",
    "Iron",
    "Eagle",
    "Rum",
    "Palm",
    "Ghost",
    "Shark",
    "Lost",
    "Dagger",
    "North",
    "Golden",
    "Star",
    "Sun",
    "Silver",
    "Pirate",
    "Azure",
  ];
  const suffixes = [
    "Bay",
    "Ridge",
    "Rock",
    "Cay",
    "Point",
    "Isle",
    "Haven",
    "Sands",
    "Key",
    "Reef",
    "Atoll",
    "Cove",
  ];
  for (let n = 0; n < 1300; n++) {
    const p = cell(
      1 + Math.floor(random() * (W - 2)),
      1 + Math.floor(random() * (H - 2)),
    );
    if (
      homes.some(
        ([x, y]) => Math.abs(x - col(p)) <= 5 && Math.abs(y - row(p)) <= 4,
      ) ||
      g.ports.some((o) => dist(o.p, p) < spacing)
    )
      continue;
    const k = g.ports.length;
    island(p, prefixes[k % 25] + " " + suffixes[Math.floor(k / 25)]);
    g.ports.at(-1)!.site = sites[Math.floor(random() * sites.length)];
  }
  return g;
}
