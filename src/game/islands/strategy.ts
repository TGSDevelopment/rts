import { effect } from "../fleet/refit.js";
import {
  type Fleet,
  type Game,
  type Port,
  dist,
  openPorts,
  land,
  has,
  warship,
} from "../core/world.js";

const sites = {
  cove: { name: "Sheltered cove", effect: "A natural home harbor" },
  timber: { name: "Ironwood forest", effect: "+5 timber per turn" },
  orchard: { name: "Fruit groves", effect: "+12 stores per turn" },
  reef: {
    name: "Barrier reef",
    effect: "+8 coastal damage and +12 battery strength",
  },
  silver: { name: "Silver vein", effect: "+14 gold per turn" },
  spires: {
    name: "Basalt spires",
    effect: "+2 port sight from the high cliffs",
  },
  mangrove: {
    name: "Mangrove delta",
    effect: "+3 timber and +6 stores per turn",
  },
  lagoon: {
    name: "Careening bay",
    effect: "+6 hull repaired per docked ship each turn",
  },
  salt: { name: "Salt flats", effect: "+8 gold and +6 stores per turn" },
};
export type Site = keyof typeof sites;
export function site(o: Port) {
  return sites[o.site ?? "cove"];
}

export const defenses = {
  guns: {
    name: "Coastal artillery",
    tiers: ["Gun platforms", "Heavy mortars", "Grand battery"],
    description: "+6 hull damage per level. Heavy mortars reach two hexes.",
    gold: 95,
    wood: 35,
  },
  chains: {
    name: "Harbor barriers",
    tiers: ["Log booms", "Iron chain", "Sea gate"],
    description:
      "+10 battery strength and +5 boarding crew required per level.",
    gold: 80,
    wood: 40,
  },
  signal: {
    name: "Signal corps",
    tiers: ["Watch posts", "Signal flags", "Beacon network"],
    description: "+1 sight and +3 battery recovery per level.",
    gold: 70,
    wood: 25,
  },
};
export type Coast = keyof typeof defenses;
export const branches = Object.keys(defenses) as Coast[];
export const coastalLevel = (o: Port, k: Coast) => o.coast?.[k] ?? 0;
export const coastalLimit = (o: Port) => (o.level === 2 ? 3 : 2);
export function defenseCost(o: Port, k: Coast) {
  const n = coastalLevel(o, k) + 1;
  return { gold: n * defenses[k].gold, wood: n * defenses[k].wood };
}
export function battery(o: Port, turn: number) {
  const gun = coastalLevel(o, "guns"),
    barrier = coastalLevel(o, "chains"),
    reef = o.site === "reef";
  const max =
    (o.level === 2 ? 40 : 22) +
    10 * barrier +
    (reef ? 12 : 0) +
    (focusOf(o)?.strength ?? 0);
  const silent = (o.silenced ?? -1) >= turn;
  return {
    max,
    strength: silent ? 0 : Math.max(0, max - (o.breach ?? 0)),
    silent,
    range: gun >= 2 ? 2 : 1,
    damage:
      (o.level === 2 ? 18 : 8) +
      6 * gun +
      (reef ? 8 : 0) +
      (focusOf(o)?.guns ?? 0),
    recovery: 4 + 3 * coastalLevel(o, "signal"),
  };
}
// Shore guns soften a fleet. Only ship combat and the assault can decide control.
export function shoreDamage(s: Fleet, amount: number) {
  let loss = 0;
  for (const h of s.members) {
    const n = Math.min(h.hp - 1, amount - loss);
    h.hp -= n;
    loss += n;
    if (loss === amount) break;
  }
  return loss;
}
export const charters = {
  survey: {
    title: "Beyond the Soundings",
    role: "Exploration",
    perk: "+1 fleet sight",
    story:
      "Bring back a chart of three wild shores before rival flags reach them.",
    goal: 3,
    objective: "Sail alongside three distinct unclaimed islands.",
    requires: "Scout sloop",
  },
  colony: {
    title: "A Flag in the Sand",
    role: "Settlement",
    perk: "+25 starting stores at new outposts",
    story:
      "Found a refuge on a distant shore and leave a garrison to guard the passage.",
    goal: 2,
    objective: "Establish an outpost, then install a coastal upgrade there.",
    requires: "Scout or warship",
  },
  trade: {
    title: "The Spice Run",
    role: "Trade",
    perk: "+20 gold per delivery",
    story:
      "Keep a convoy afloat across three loaded deliveries. An escort can protect your investment.",
    goal: 3,
    objective: "Deliver cargo on three trade legs.",
    requires: "Merchant",
  },
  hunt: {
    title: "The Red Pennant",
    role: "Privateering",
    perk: "+10 XP per battle won",
    story: "Survive two engagements and bring your colors back to port.",
    goal: 2,
    objective: "Win two naval battles with this fleet.",
    requires: "Scout or warship",
  },
};
export type Charter = keyof typeof charters;
export type Voyage = {
  kind: Charter;
  start: number;
  count: number;
  islands: number[];
};
export const tradeGold = (s: Fleet, from: number, to: number) =>
  50 +
  dist(from, to) * 5 +
  (s.route?.cargo
    ? s.members.reduce((n, h) => n + effect(h, "profit"), 0)
    : 0) +
  (s.owner === 3 ? 25 : 0) +
  (s.honors?.includes("trade") ? 20 : 0);
export const accepts = (s: Fleet, k: Charter) =>
  k === "survey"
    ? has(s, "scout")
    : k === "trade"
      ? has(s, "trade")
      : warship(s);
export const docked = (g: Game, s: Fleet) =>
  openPorts(g, s.owner).some((o) => dist(o.p, s.p) === 1);
export function progress(g: Game, s: Fleet) {
  const v = s.voyage;
  if (!v) return "";
  if (v.count >= charters[v.kind].goal)
    return docked(g, s)
      ? "Claim your reward at port"
      : "Return to a friendly port";
  if (v.kind === "colony" && v.count === 1)
    return "Build a coastal upgrade at " + land(g, v.islands[0])!.name;
  return charters[v.kind].objective;
}
export function advance(s: Fleet, k: Charter, p?: number) {
  const v = s.voyage;
  if (!v || v.kind !== k || v.count >= charters[k].goal) return;
  if (p !== undefined) {
    if (v.islands.includes(p)) return;
    v.islands.push(p);
  }
  v.count++;
}
export const voyageUnlock = (s: Fleet) =>
  s.voyage && s.voyage.count >= charters[s.voyage.kind].goal;

type Focus = {
  name: string;
  gold?: number;
  wood?: number;
  food?: number;
  yard?: number;
  training?: number;
  guns?: number;
  strength?: number;
  morale?: number;
};
export const specialties = {
  arsenal: { name: "Naval arsenal", yard: 6, wood: -3 },
  market: { name: "Commercial port", gold: 16, training: -3 },
  garrison: { name: "Military garrison", training: 6, food: -5 },
  farms: { name: "Agricultural colony", food: 16, wood: -2 },
  timber: { name: "Timber colony", wood: 8, food: -4 },
  fortress: { name: "Fortress island", strength: 20, guns: 6, gold: -8 },
  haven: { name: "Pirate haven", gold: 10, training: 3, morale: -15 },
  capital: { name: "Administrative center", morale: 18, gold: 6, yard: -3 },
} satisfies Record<string, Focus>;
export type Specialty = keyof typeof specialties;
export const focusOf = (o: Port): Focus | undefined =>
  o.specialty && specialties[o.specialty];
export const roleDelay = (g: Game, o: Port) =>
  Math.max(0, (o.redesigned ?? -8) + 8 - g.turn);
export function roleEffects(k: Specialty) {
  const labels = {
    gold: "gold",
    wood: "timber",
    food: "stores",
    yard: "shipbuilding",
    training: "training",
    strength: "battery strength",
    guns: "coastal damage",
    morale: "morale",
  };
  const role: Focus = specialties[k];
  return (Object.keys(labels) as (keyof typeof labels)[])
    .filter((key) => role[key])
    .map((key) => (role[key]! > 0 ? "+" : "") + role[key] + " " + labels[key])
    .join(" · ");
}
