import { bonus } from "./captains.js";
import type { Hull, Fleet, Port, Kind } from "../core/world.js";

import { fittings, type Stat, type Tech } from "./fittings.js";
export { fittings, type Tech };
export const isTech = (v: unknown): v is Tech =>
  typeof v === "string" && Object.hasOwn(fittings, v);
export const fitted = (h: Hull, t: Tech) => !!h.tech?.includes(t);
export const shipRank = (h: Hull) => 1 + (h.tech?.length ?? 0);
export const fleetRank = (s: Fleet) => Math.max(...s.members.map(shipRank));
export const rankSuffix = (s: Fleet) =>
  fleetRank(s) > 1 ? "  ★" + fleetRank(s) : "";
export const effect = (h: Hull, stat: Stat) =>
  h.tech?.reduce(
    (n, t) => n + (fittings[t].stat === stat ? fittings[t].value : 0),
    0,
  ) ?? 0;

// Each row reads foundation, two alternatives, then the two follow-ups.
// An advanced row grows out of a specific earlier fitting.
type Fork = { name: string; keys: [Tech, Tech, Tech, Tech, Tech]; from?: Tech };
const guns: Fork = {
  name: "Gunnery",
  keys: ["carriages", "shot", "optics", "ordnance", "drill"],
};
const rig: Fork = {
  name: "Upper deck",
  keys: ["canvas", "topsails", "gunDeck", "royals", "carronades"],
};
const hull: Fork = {
  name: "Hull",
  keys: ["frames", "bracing", "caulking", "plating", "carpenters"],
};
const cargo: Fork = {
  name: "Logistics",
  keys: ["barrels", "nets", "compass", "hold", "lookout"],
};
const battle = [guns, rig, hull, cargo];
export const trees: Record<Kind, Fork[]> = {
  scout: [
    rig,
    { name: "Survey", keys: ["lead", "compass", "sweep", "lookout", "pilot"] },
  ],
  trade: [
    guns,
    cargo,
    {
      name: "Commerce",
      keys: ["tally", "factor", "runner", "spices", "escort"],
    },
  ],
  supply: [
    cargo,
    hull,
    {
      name: "Tender",
      keys: ["davits", "hawser", "galley", "tackles", "depot"],
    },
  ],
  brig: [
    guns,
    {
      name: "Sailing",
      keys: ["canvas", "topsails", "wheel", "royals", "rudder"],
    },
    hull,
    cargo,
  ],
  frigate: [
    ...battle,
    {
      name: "Pursuit",
      from: "royals",
      keys: ["coursers", "stays", "cutters", "chase", "jibs"],
    },
    {
      name: "Boarding",
      from: "carronades",
      keys: ["boarding", "marines", "pumps", "buckshot", "jury"],
    },
  ],
  line: [
    ...battle,
    {
      name: "Command",
      from: "royals",
      keys: ["flagship", "pennants", "lighter", "vanguard", "clipper"],
    },
    {
      name: "Citadel",
      from: "carronades",
      keys: ["citadel", "knees", "bulkhead", "belt", "foundry"],
    },
    {
      name: "Artillery",
      from: "ordnance",
      keys: ["arsenal", "mortar", "long", "thunder", "powder"],
    },
    {
      name: "Fire control",
      from: "drill",
      keys: ["director", "relay", "pivots", "barrage", "traverse"],
    },
  ],
};

export function requirement(kind: Kind, t: Tech) {
  const fork = trees[kind].find((b) => b.keys.includes(t));
  if (!fork) return;
  const row = fork.keys.indexOf(t),
    tier = (fork.from ? 3 : 0) + [1, 2, 2, 3, 3][row];
  return {
    fork,
    tier,
    parent: row === 0 ? fork.from : fork.keys[row < 3 ? 0 : row - 2],
    alternative:
      row === 1 ? fork.keys[2] : row === 2 ? fork.keys[1] : undefined,
    xp: [0, 0, 10, 30, 50, 80, 120][tier],
    gold: [0, 55, 105, 175, 200, 240, 310][tier],
    wood: [0, 15, 30, 50, 55, 65, 85][tier],
  };
}
export function blockedBy(h: Hull, t: Tech): Tech | undefined {
  const r = requirement(h.kind, t);
  if (!r || fitted(h, t)) return;
  if (r.alternative && fitted(h, r.alternative)) return r.alternative;
  if (r.parent) return blockedBy(h, r.parent);
}
export function unavailable(h: Hull, t: Tech, port?: Port) {
  if (fitted(h, t)) return "Installed";
  const r = requirement(h.kind, t);
  if (!r) return "Wrong ship design";
  if (blockedBy(h, t)) return "Other path chosen";
  if (r.parent && !fitted(h, r.parent))
    return "Needs " + fittings[r.parent].name;
  if (h.xp < r.xp) return "Needs " + r.xp + " XP";
  if (!port) return "Dock at a friendly port";
  if (r.tier >= 3 && port.level < 2) return "Requires a naval base";
  return "";
}
export const extraRepairs = (h: Hull) => effect(h, "dock");
export const battleRepair = (h: Hull) =>
  30 + effect(h, "repair") + bonus(h).repair;
export const sightRange = (h: Hull) =>
  (h.kind === "scout" ? 5 : 3) + effect(h, "sight") + bonus(h).sight;
