import {
  type Fleet,
  type Game,
  type Order,
  fleet,
  stats,
} from "../core/world.js";
import { admirals, cleanName } from "./captains.js";

export const captained = (s: Fleet) => s.members.some((h) => h.captain);
export const navyOf = (g: Game, s: Fleet) =>
  g.players[s.owner].navies?.find((n) => n.id === s.navy);

export function commands(g: Game, owner: number) {
  return [
    ...fleet(g, owner),
    ...(g.players[owner].recovery ?? []).map((r) => r.fleet),
  ];
}

// Fleet membership is authoritative. Project the flag officer onto hulls so
// combat, ship previews and visible opponents all use the same stat functions.
export function syncNavies(g: Game, owner: number) {
  const p = g.players[owner];
  const active = new Set<number>();
  for (const s of commands(g, owner)) {
    const group = captained(s) ? navyOf(g, s) : undefined;
    if (group) active.add(group.id);
    else delete s.navy;
    if (s.members.every((h) => h.admiral === group?.admiral)) continue;
    for (const h of s.members) {
      if (group?.admiral) h.admiral = group.admiral;
      else delete h.admiral;
    }
    // A new posting can't restore movement spent or lost this turn.
    s.mp = Math.min(s.mp, stats(s).speed);
  }
  if (p.navies) p.navies = p.navies.filter((n) => active.has(n.id));
}

function validateRoster(ships: Fleet[], a: Order) {
  const { units, admiral } = a;
  if (
    admiral !== undefined &&
    (typeof admiral !== "string" || !Object.hasOwn(admirals, admiral))
  )
    throw Error("Unknown admiral.");
  if (
    !Array.isArray(units) ||
    !units.length ||
    units.length > ships.length ||
    new Set(units).size !== units.length
  )
    throw Error("Select one or more distinct fleets.");
  for (const id of units) {
    const s = ships.find((v) => v.id === id);
    if (!s || !captained(s))
      throw Error("Each fleet needs one of your captains.");
    if (s.navy !== undefined && s.navy !== a.id)
      throw Error("Release that fleet from its navy group first.");
  }
  return units;
}

export function groupName(g: Game, owner: number, name: unknown, id?: number) {
  const value = cleanName(name);
  if (
    g.players[owner].navies?.some(
      (n) => n.id !== id && n.name.toLowerCase() === value.toLowerCase(),
    )
  )
    throw Error("Choose a different navy group name.");
  return value;
}

export function navyOrder(g: Game, owner: number, a: Order) {
  const p = g.players[owner],
    groups = p.navies ?? [];
  const existing = groups.find((n) => n.id === a.id);
  if (!existing && (a.id !== undefined || a.type === "disbandNavy"))
    throw Error("Select one of your navy groups.");
  if (a.type === "disbandNavy") {
    p.navies = groups.filter((n) => n !== existing);
  } else {
    const ships = commands(g, owner);
    const units = validateRoster(ships, a);
    const name = groupName(g, owner, a.name, a.id);
    const others = groups.filter((n) => n !== existing);
    if (a.admiral && others.some((n) => n.admiral === a.admiral))
      throw Error("Relieve that admiral from their current group first.");
    const id = existing?.id ?? Math.max(0, ...groups.map((n) => n.id)) + 1;
    const group = { id, name, admiral: a.admiral };
    p.navies = existing
      ? groups.map((n) => (n === existing ? group : n))
      : [...groups, group];
    for (const s of ships) {
      if (units.includes(s.id)) s.navy = id;
      else if (s.navy === id) delete s.navy;
    }
  }
  syncNavies(g, owner);
}
