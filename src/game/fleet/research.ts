import { type Game, type Player, openPorts } from "../core/world.js";
export const studies = {
  engineering: [
    "Naval engineering",
    "Standard frames",
    "+2 shipbuilding work at every port",
  ],
  gunnery: ["Gunnery", "Mortar tables", "+10 battery damage when bombarding"],
  logistics: [
    "Logistics",
    "Preserved stores",
    "+10 supplies from naval victories and +20 starting stores at new outposts",
  ],
  administration: [
    "Administration",
    "Correspondence schools",
    "+2 research per turn",
  ],
  military: [
    "Military",
    "Drill manuals",
    "+3 crew training work at every port",
  ],
  navigation: [
    "Navigation",
    "Coastal pilots",
    "+12 gold per loaded trade delivery",
  ],
} as const;
export const doctrines = {
  line: ["Fleet in Being", "+4 shipyard work at naval bases"],
  raiders: [
    "Commerce Raiding",
    "+60 gold after a naval victory with up to two surviving ships",
  ],
  seapower: [
    "Maritime Supremacy",
    "+35 gold from escorted deliveries of cargo",
  ],
  expedition: [
    "Expeditionary Warfare",
    "+15 coastal bombardment damage and +30 starting stores at new outposts",
  ],
  confederacy: [
    "Pirate Confederacy",
    "+15 XP per surviving ship after a naval victory",
  ],
} as const;
export type Study = keyof typeof studies;
export type Doctrine = keyof typeof doctrines;
export type Research = {
  levels: Partial<Record<Study, number>>;
  active?: { field: Study; work: number };
  doctrine?: Doctrine;
};
export const tier = (p: Player, key: Study) => p?.research?.levels[key] ?? 0;
export const required = (p: Player, key: Study) => (tier(p, key) ? 70 : 30);
export const priceOf = (p: Player, key: Study) => (tier(p, key) ? 180 : 85);
export function output(g: Game, i: number) {
  const ports = openPorts(g, i);
  if (!ports.length) return 0;
  return (
    5 +
    Math.min(6, ports.filter((o) => o.level === 2).length * 2) +
    2 * tier(g.players[i], "administration")
  );
}
export function begin(p: Player, key?: Study) {
  if (!key || !Object.hasOwn(studies, key) || tier(p, key) >= 2)
    throw Error("Choose an available study.");
  if (p.research?.active) throw Error("Finish the active study first.");
  const price = priceOf(p, key);
  if (p.gold < price) throw Error("Insufficient gold.");
  p.gold -= price;
  (p.research ??= { levels: {} }).active = { field: key, work: 0 };
}
export function adopt(p: Player, key?: Doctrine) {
  const r = p.research;
  if (
    !key ||
    !Object.hasOwn(doctrines, key) ||
    !r ||
    !Object.keys(r.levels).length
  )
    throw Error("Complete one study to adopt a doctrine.");
  if (r.doctrine) throw Error("Your fleet has already adopted a doctrine.");
  r.doctrine = key;
}
export function studyTurn(g: Game, i: number, report: (line: string) => void) {
  const p = g.players[i],
    r = p.research;
  if (r?.active) {
    const a = r.active;
    a.work += output(g, i);
    if (a.work >= required(p, a.field)) {
      r.levels[a.field] = tier(p, a.field) + 1;
      delete r.active;
      report(studies[a.field][1] + " reached level " + r.levels[a.field] + ".");
    }
  }
  if (!p.human) {
    if (r && !r.doctrine && Object.keys(r.levels).length)
      adopt(p, (["confederacy", "line", "expedition", "seapower"] as const)[i]);
    if (!r?.active && p.gold >= 450 && output(g, i) > 0) {
      const keys = Object.keys(studies) as Study[];
      const choices = keys.filter((k) => tier(p, k) < 2);
      if (choices.length) begin(p, choices[i % choices.length]);
    }
  }
}
export const bombardment = (p: Player) =>
  10 * tier(p, "gunnery") + (p.research?.doctrine === "expedition" ? 15 : 0);
export const founding = (p: Player) =>
  20 * tier(p, "logistics") + (p.research?.doctrine === "expedition" ? 30 : 0);
export const commerce = (p: Player, cargo: number, escorted: boolean) =>
  cargo
    ? 12 * tier(p, "navigation") +
      (escorted && p.research?.doctrine === "seapower" ? 35 : 0)
    : 0;
