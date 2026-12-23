import { peaceful } from "../diplomacy/diplomacy.js";
import { coastalLevel, branches, site, focusOf } from "./strategy.js";
import { extraRepairs } from "../fleet/refit.js";
import {
  type Game,
  type Port,
  type Work,
  type Kind,
  price,
  near,
  land,
  at,
  type Census,
  dist,
  ports,
  openPorts,
  specs,
  maxHull,
} from "../core/world.js";

// Island economy shared by the server simulation and the browser port screen.
// Every number the port screen shows comes from these functions, so the
// breakdowns always match what the server will actually do at turn end.
export const works: Record<
  Work,
  { name: string; gold: number; wood: number; about: string }
> = {
  market: {
    name: "Market",
    gold: 90,
    wood: 25,
    about: "Taxes trade and lifts spirits",
  },
  plantation: {
    name: "Plantation",
    gold: 70,
    wood: 30,
    about: "Grows stores for ships and settlers",
  },
  sawmill: {
    name: "Sawmill",
    gold: 80,
    wood: 15,
    about: "Cuts timber for the shipyard",
  },
  drydock: {
    name: "Drydock",
    gold: 110,
    wood: 45,
    about: "Patches docked hulls every turn",
  },
  barracks: {
    name: "Barracks",
    gold: 95,
    wood: 35,
    about: "Drills recruits while the shipyard builds hulls",
  },
  tavern: {
    name: "Tavern",
    gold: 60,
    wood: 25,
    about: "Keeps settlers content and draws recruits",
  },
  fort: {
    name: "Fort",
    gold: 120,
    wood: 55,
    about: "Steadies the garrison and resists capture",
  },
  lighthouse: {
    name: "Lighthouse",
    gold: 95,
    wood: 35,
    about: "Spots distant sails in the fog",
  },
  cottages: {
    name: "Cottages",
    gold: 50,
    wood: 35,
    about: "Houses a larger population",
  },
};
// In the same order as buildings.png
export const workOrder: Work[] = [
  "market",
  "plantation",
  "sawmill",
  "drydock",
  "tavern",
  "fort",
  "cottages",
  "lighthouse",
  "barracks",
];
export const level = (o: Port, k: Work) => o.works?.[k] ?? 0;
// Port rank is derived from existing improvements, including old saves.
// The economic level stays 1 or 2 so promotion does not multiply income.
export const designs: Kind[] = [
  "scout",
  "trade",
  "supply",
  "brig",
  "frigate",
  "line",
];
export const requiredRank: Record<Kind, number> = {
  scout: 1,
  trade: 1,
  supply: 1,
  brig: 2,
  frigate: 3,
  line: 4,
};
export const rankNames = [
  "Unclaimed",
  "Outpost",
  "Developed outpost",
  "Naval base",
  "Grand naval base",
];
export const outpostGoal = 2,
  baseGoal = 4;
export const investment = (o: Port) =>
  workOrder.reduce((n, k) => n + level(o, k), 0) +
  branches.reduce((n, k) => n + coastalLevel(o, k), 0);
export function rank(o: Port) {
  if (o.reportedRank !== undefined) return o.reportedRank;
  if (o.level === 2) return investment(o) >= baseGoal ? 4 : 3;
  return o.level ? (investment(o) >= outpostGoal ? 2 : 1) : 0;
}
export const canBuild = (o: Port, k: Kind) =>
  typeof k === "string" &&
  Object.hasOwn(specs, k) &&
  rank(o) >= requiredRank[k];
export const berth = (g: Game, o: Port) =>
  near(o.p).find((p) => !land(g, p) && !at(g, p));
export function buildCost(i: number, kinds: Kind[]) {
  return kinds.reduce(
    (c, k) => ({
      gold: c.gold + price(i, k),
      wood: c.wood + specs[k].wood,
      crew: c.crew + specs[k].crew,
    }),
    { gold: 0, wood: 0, crew: 0 },
  );
}
export const portSight = (o: Port) =>
  (o.level === 2 ? 4 : 3) +
  level(o, "lighthouse") +
  coastalLevel(o, "signal") +
  (o.site === "spires" ? 2 : 0);
// Outposts can build one level of each improvement. Bases can reach three.
export const maxLevel = (o: Port) => (o.level === 2 ? 3 : 1);
export const workCost = (o: Port, k: Work) => {
  const n = level(o, k) + 1;
  return { gold: works[k].gold * n, wood: works[k].wood * n };
};
// What each improvement does at a given level, for the improvement cards.
export function effect(
  k: Work,
  n: number,
  mark: (key: "gold" | "food" | "wood" | "crew", v: number) => string = (
    key,
    v,
  ) =>
    v +
    " " +
    { gold: "gold", food: "stores", wood: "timber", crew: "crew" }[key],
) {
  if (!n) return "No effect yet";
  return {
    market: "+" + mark("gold", 6 * n) + ", +" + 3 * n + " happiness",
    plantation: "+" + mark("food", 5 * n),
    sawmill: "+" + mark("wood", 3 * n),
    barracks: "+" + 3 * n + " training work per turn",
    drydock:
      "+" +
      2 * n +
      " shipbuilding work, " +
      repairRate(n) +
      " hull per ship each turn, repairs " +
      20 * n +
      "% cheaper",
    tavern:
      "+" +
      8 * n +
      " happiness, recruit " +
      mark("crew", 20 + 5 * n) +
      " for " +
      mark("gold", 45 - 5 * n),
    fort:
      "+" + 12 * n + " morale, captors need " + mark("crew", 10 * n) + " extra",
    lighthouse: "+" + n + " hex" + (n === 1 ? "" : "es") + " of coastal sight",
    cottages: "+" + 30 * n + " housing",
  }[k];
}

export function settle(o: Port, turn: number) {
  o.pop ??= o.level === 2 ? 80 : 30;
  o.happy ??= o.level === 2 ? 70 : 62;
  o.morale ??= o.level === 2 ? 60 : 50;
  o.works ??= {};
  o.history ??= [];
  if (!o.history.length) o.history.push(census(o, turn, undefined, 0));
}

export const housing = (o: Port) =>
  30 + 40 * o.level + 30 * level(o, "cottages");
// Hands needed to work the port at full capacity.
export const labor = (o: Port) => 15 + 20 * o.level;
const repairRate = (drydock: number) => 4 + 8 * drydock;
export const dockRepair = (o: Port) =>
  repairRate(level(o, "drydock")) + (o.site === "lagoon" ? 6 : 0);
export const repairCost = (o: Port) => {
  const cut = 1 - 0.2 * level(o, "drydock");
  return { gold: Math.round(40 * cut), wood: Math.round(12 * cut) };
};
export const recruitment = (o: Port) => {
  const n = level(o, "tavern");
  return { gold: 45 - 5 * n, crew: 20 + 5 * n };
};
export const captureCrew = (o: Port) =>
  15 + 10 * level(o, "fort") + 5 * coastalLevel(o, "chains");
export const siegeGoal = (o: Port) => 1 + o.level + level(o, "fort");
export const siegeStores = (o: Port) => (o.level === 2 ? 10 : 6);
export const rallyCost = 25;
export const assaultCost = 10;

export type Factor = [label: string, value: number];
const sum = (f: Factor[]) => f.reduce((n, [, v]) => n + v, 0);
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const recent = (since: number | undefined, turn: number, span: number) =>
  since !== undefined && turn - since < span;

export function happiness(g: Game, o: Port) {
  const pop = o.pop ?? 0,
    crowd = pop / housing(o),
    upkeep = Math.ceil(pop / 20);
  const f: Factor[] = [["Baseline", 62]];
  if (o.level === 2) f.push(["Base amenities", 8]);
  if (level(o, "tavern")) f.push(["Tavern", 8 * level(o, "tavern")]);
  if (level(o, "market")) f.push(["Market goods", 3 * level(o, "market")]);
  if (crowd > 0.85)
    f.push([
      "Overcrowding",
      -Math.min(25, Math.round(((crowd - 0.85) / 0.15) * 25)),
    ]);
  if (o.stock === 0) f.push(["Empty storehouses", -25]);
  else if (o.stock < upkeep * 3) f.push(["Short rations", -15]);
  if (recent(o.taken, g.turn, 8))
    f.push(["Recent conquest", -(8 - (g.turn - o.taken!)) * 4]);
  if (recent(o.drafted, g.turn, 2)) f.push(["Press gangs", -10]);
  const morale = o.morale ?? 50;
  if (morale >= 70) f.push(["Proud garrison", 5]);
  if (morale < 30) f.push(["Unrest", -8]);
  return { target: clamp(sum(f)), factors: f };
}

export function morale(g: Game, o: Port) {
  const f: Factor[] = [["Baseline", 45]];
  const role = focusOf(o);
  if (role?.morale) f.push([role.name, role.morale]);
  if (o.level === 2) f.push(["Base garrison", 10]);
  if (level(o, "fort")) f.push(["Fort", 12 * level(o, "fort")]);
  if (g.ships.some((s) => s.owner === o.owner && dist(s.p, o.p) === 1))
    f.push(["Fleet in harbour", 10]);
  if (
    g.ships.some(
      (s) =>
        s.owner !== o.owner &&
        !peaceful(g, s.owner, o.owner) &&
        dist(s.p, o.p) <= 3,
    )
  )
    f.push(["Enemy sails nearby", -15]);
  const civic = Math.round(((o.happy ?? 50) - 50) * 0.3);
  if (civic) f.push(["Civic mood", civic]);
  if (recent(o.taken, g.turn, 5)) f.push(["Fresh conquest", -15]);
  return { target: clamp(sum(f)), factors: f };
}

export function efficiency(o: Port) {
  const workforce = Math.min(1, (o.pop ?? 0) / labor(o));
  const mood = 0.65 + (0.5 * (o.happy ?? 50)) / 100;
  const unrest = (o.morale ?? 50) < 30 ? 0.85 : 1;
  return { workforce, mood, unrest, total: workforce * mood * unrest };
}

// Production before and after efficiency, with every contributing source.
export function yields(o: Port) {
  const eff = efficiency(o).total;
  const parts: Record<"gold" | "wood" | "food", Factor[]> = {
    gold: [
      ["Port dues", 12 * o.level],
      ["Market", 6 * level(o, "market")],
    ],
    wood: [
      ["Timber camps", 4 * o.level],
      ["Sawmill", 3 * level(o, "sawmill")],
    ],
    food: [
      ["Fishing & farms", 10 * o.level],
      ["Plantation", 5 * level(o, "plantation")],
    ],
  };
  const role = focusOf(o);
  if (role)
    for (const k of ["gold", "food", "wood"] as const)
      if (role[k]) parts[k].push([role.name, role[k]]);
  if (o.site === "silver") parts.gold.push([site(o).name, 14]);
  if (o.site === "timber") parts.wood.push([site(o).name, 5]);
  if (o.site === "orchard") parts.food.push([site(o).name, 12]);
  if (o.site === "salt") parts.gold.push([site(o).name, 8]);
  if (o.site === "mangrove") parts.wood.push([site(o).name, 3]);
  if (o.site === "mangrove" || o.site === "salt")
    parts.food.push([site(o).name, 6]);
  if (o.owner === 2 && o.level === 2) parts.wood.push(["Faction bonus", 2]);
  return {
    eff,
    parts,
    gold: Math.round(sum(parts.gold) * eff),
    wood: Math.round(sum(parts.wood) * eff),
    food: Math.round(sum(parts.food) * eff),
    upkeep: Math.ceil((o.pop ?? 0) / 20),
  };
}

export function portIncome(o: Port) {
  const y = yields(o);
  return {
    gold: o.siege ? 0 : y.gold,
    wood: o.siege ? 0 : y.wood,
    food: y.food - y.upkeep,
  };
}
export function income(g: Game, i: number) {
  return ports(g, i).reduce(
    (n, o) => {
      const y = portIncome(o);
      return {
        gold: n.gold + y.gold,
        wood: n.wood + y.wood,
        food: n.food + y.food,
      };
    },
    { gold: 0, wood: 0, food: 0 },
  );
}

function census(
  o: Port,
  turn: number,
  y: ReturnType<typeof yields> | undefined,
  repaired: number,
): Census {
  y ??= yields(o);
  return {
    turn,
    pop: o.pop ?? 0,
    housing: housing(o),
    happy: o.happy ?? 0,
    morale: o.morale ?? 0,
    gold: y.gold,
    wood: y.wood,
    food: y.food,
    upkeep: y.upkeep,
    stock: o.stock,
    repaired,
  };
}

const approach = (now: number, target: number, rate: number) => {
  const step = (target - now) * rate;
  return clamp(
    now +
      (Math.abs(step) < 1
        ? Math.sign(target - now) * Math.min(1, Math.abs(target - now))
        : step),
  );
};

// Resolve one turn of island life: pay out production, feed settlers,
// mend docked ships, shift the mood and record the ledger.
export function season(g: Game) {
  const repaired = new Map<Port, number>();
  for (const s of g.ships) {
    const docks = openPorts(g, s.owner).filter((o) => dist(s.p, o.p) === 1);
    if (!docks.length) continue;
    const dock = docks.reduce((a, b) =>
      dockRepair(b) > dockRepair(a) ? b : a,
    );
    const rate = dockRepair(dock);
    let mended = 0;
    for (const h of s.members) {
      const next = Math.min(maxHull(h), h.hp + rate + extraRepairs(h));
      mended += next - h.hp;
      h.hp = next;
    }
    repaired.set(dock, (repaired.get(dock) ?? 0) + mended);
  }
  for (const o of g.ports) {
    if (o.owner < 0) continue;
    settle(o, g.turn);
    const y = yields(o),
      p = o.siege ?? g.players[o.owner];
    p.gold += y.gold;
    p.wood += y.wood;
    const fed = o.stock + y.food >= y.upkeep;
    o.stock = Math.max(0, Math.min(500, o.stock + y.food - y.upkeep));
    o.happy = approach(o.happy!, happiness(g, o).target, 0.35);
    o.morale = approach(o.morale!, morale(g, o).target, 0.4);
    const room = housing(o);
    if (!fed) o.pop = Math.max(5, o.pop! - Math.ceil(o.pop! * 0.06));
    else {
      const growth =
        (o.pop! * 0.06 * (o.happy - 45)) / 55 + (o.happy >= 55 ? 1 : 0);
      o.pop = Math.max(
        5,
        Math.min(Math.max(room, o.pop!), Math.round(o.pop! + growth)),
      );
    }
    o.history!.push(census(o, g.turn, y, repaired.get(o) ?? 0));
    if (o.history!.length > 30) o.history!.shift();
  }
}

// The public face of a port: what a rival can see from offshore.
export function facade(o: Port, seen?: number): Port {
  const fort = level(o, "fort");
  return {
    p: o.p,
    name: o.name,
    owner: o.owner,
    level: o.level,
    stock: 0,
    reportedRank: rank(o),
    specialty: o.specialty,
    site: o.site,
    coast: o.coast ? { ...o.coast } : undefined,
    breach: o.breach,
    silenced: o.silenced,
    art: o.art,
    ...(fort ? { works: { fort } } : {}),
    ...(seen !== undefined ? { seen } : {}),
  };
}
