import { bonus } from "./captains.js";
import type { Hull, Fleet, Port } from "../core/world.js";

// Rows correspond to the five rows of refits.png. Each column is a fork:
// foundation -> one of two specializations -> its own advanced fitting.
export const branches = ["Gunnery", "Sailing", "Hull", "Logistics"];
export const fittings = {
  carriages: [
    "Gun carriages",
    "+3 power",
    "Stabilize the battery under recoil. Power affects broadsides and quick battles.",
  ],
  canvas: [
    "New canvas",
    "+6 battle speed",
    "Catch more wind on a straight course in manual battles.",
  ],
  frames: [
    "Oak frames",
    "+12 hull",
    "Strengthen the ribs. Existing damage is preserved.",
  ],
  barrels: [
    "Sealed casks",
    "+20 capacity",
    "Increase the fleet’s shared stores. Resupply to fill the new space.",
  ],
  shot: [
    "Heavy shot",
    "+5 power",
    "Strike harder at normal range. This commits the battery to heavy ordnance.",
  ],
  topsails: [
    "Topsails",
    "+1 move per turn",
    "Raise campaign speed next turn. A slower companion can still limit fleet speed.",
  ],
  bracing: [
    "Cross bracing",
    "+20 hull",
    "Brace the sides against sustained broadsides.",
  ],
  nets: [
    "Cargo nets",
    "+35 capacity",
    "Secure additional stores on deck for long voyages.",
  ],
  optics: [
    "Range sights",
    "+45 gun range",
    "Open fire from farther away in manual combat.",
  ],
  wheel: [
    "Geared helm",
    "+15° turn per second",
    "Bring the guns to bear faster when crossing a moving target.",
  ],
  caulking: [
    "Caulking",
    "+6 dock repair",
    "Recover six extra hull points each turn beside a friendly port.",
  ],
  compass: [
    "Navigation",
    "+1 sight",
    "Extend this vessel’s vision. The best lookout sets sight for the fleet.",
  ],
  ordnance: [
    "Royal guns",
    "+7 power",
    "Mount heavy long guns for a stronger broadside and quick battle rating.",
  ],
  royals: [
    "Royal sails",
    "+9 battle speed",
    "Increase straight-line combat speed for pursuit and escape.",
  ],
  plating: [
    "Iron plating",
    "+30 hull",
    "Reinforce the waterline for close engagements.",
  ],
  hold: [
    "Deep hold",
    "+50 capacity",
    "Maximize carrying capacity for expedition fleets.",
  ],
  drill: [
    "Gunnery drill",
    "−0.8 s reload",
    "Shorten the interval between volleys in manual combat.",
  ],
  rudder: [
    "Balanced rudder",
    "+20° turn per second",
    "Turn tightly to protect the stern or line up a raking shot.",
  ],
  carpenters: [
    "Carpenters",
    "+25 battle repair",
    "Restore up to 55 hull with the once-per-battle repair order.",
  ],
  lookout: [
    "Crow’s nest",
    "+1 sight",
    "Reveal distant fleets and islands through the fog.",
  ],
} as const;
export type Tech = keyof typeof fittings;
export const techKeys = Object.keys(fittings) as Tech[];
export const isTech = (v: unknown): v is Tech =>
  typeof v === "string" && Object.hasOwn(fittings, v);
export const fitted = (h: Hull, t: Tech) => !!h.tech?.includes(t);
export const shipRank = (h: Hull) => 1 + (h.tech?.length ?? 0);
export const fleetRank = (s: Fleet) => Math.max(...s.members.map(shipRank));
export const rankSuffix = (s: Fleet) =>
  fleetRank(s) > 1 ? "  ★" + fleetRank(s) : "";
export function requirement(t: Tech) {
  const index = techKeys.indexOf(t),
    row = Math.floor(index / 4),
    branch = index % 4;
  const tier = row === 0 ? 1 : row < 3 ? 2 : 3;
  const parent =
    tier === 1 ? undefined : techKeys[tier === 2 ? branch : index - 8];
  const alternative =
    tier === 1 ? undefined : techKeys[branch + (row % 2 ? 8 : 4)];
  return {
    branch,
    row,
    tier,
    parent,
    alternative,
    gold: [0, 55, 105, 175][tier],
    wood: [0, 15, 30, 50][tier],
  };
}
export function unavailable(h: Hull, t: Tech, port?: Port) {
  const r = requirement(t);
  if (fitted(h, t)) return "Installed";
  if (r.alternative && fitted(h, r.alternative)) return "Other path chosen";
  if (r.parent && !fitted(h, r.parent)) return "Needs " + fittings[r.parent][0];
  if (!port) return "Dock at a friendly port";
  if (r.tier === 3 && port.level < 2) return "Requires a naval base";
  return "";
}
export const extraRepairs = (h: Hull) => (fitted(h, "caulking") ? 6 : 0);
export const battleRepair = (h: Hull) =>
  (fitted(h, "carpenters") ? 55 : 30) + bonus(h).repair;
export const sightRange = (h: Hull) =>
  (h.kind === "scout" ? 5 : 3) +
  Number(fitted(h, "compass")) +
  Number(fitted(h, "lookout")) +
  bonus(h).sight;
