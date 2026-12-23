import type { Fleet, Game, Hull, Order } from "../core/world.js";

// Historical notes concern the officers' service. Modifiers are game rules.
export const officers = {
  nelson: {
    name: "Horatio Nelson",
    specialty: "Close action",
    note: "At Cape St Vincent, Commodore Horatio Nelson commanded a 74-gun ship in Admiral Sir John Jervis’s fleet.",
    effect: "+5 power · 0.4 s faster reload",
    power: 5,
    reload: 0.4,
  },
  cook: {
    name: "James Cook",
    specialty: "Surveying",
    note: "James Cook commanded Endeavour on a voyage that charted the coastline of Aotearoa New Zealand.",
    effect: "+2 sight hexes · +20 gun range",
    sight: 2,
    reach: 20,
  },
  pellew: {
    name: "Edward Pellew",
    specialty: "Heavy weather",
    note: "During a gale at Plymouth, Edward Pellew carried a line from shore to the wreck of Dutton.",
    effect: "Half storm risk · +12 battle repair",
    risk: 0.5,
    repair: 12,
  },
  cochrane: {
    name: "Thomas Cochrane",
    specialty: "Maneuver",
    note: "Cochrane’s 14-gun Speedy captured the Spanish frigate El Gamo, which carried 32 guns.",
    effect: "+1 campaign speed · +12°/s turn rate",
    speed: 1,
    turn: 12,
  },
  collingwood: {
    name: "Cuthbert Collingwood",
    specialty: "Line of battle",
    note: "Collingwood was Nelson’s second in command at Trafalgar. He led the leeward column aboard Royal Sovereign.",
    effect: "+30 gun range · 0.8 s faster reload",
    reach: 30,
    reload: 0.8,
  },
  bligh: {
    name: "William Bligh",
    specialty: "Endurance",
    note: "After the mutiny on Bounty, William Bligh navigated a 23-foot launch for thousands of miles.",
    effect: "−1 store per hex (minimum 1) · +1 sight hex",
    ration: 1,
    sight: 1,
  },
};
export type Officer = keyof typeof officers;
const base = {
  power: 0,
  reload: 0,
  sight: 0,
  reach: 0,
  risk: 1,
  repair: 0,
  speed: 0,
  turn: 0,
  ration: 0,
};
export const roster = Object.keys(officers) as Officer[];
const bonuses = Object.fromEntries(
  roster.map((id) => [id, { ...base, ...officers[id] }] as const),
);
export const bonus = (h: Hull) => (h.captain ? bonuses[h.captain] : base);
export function posting(g: Game, owner: number, id: Officer) {
  for (const s of [
    ...g.ships,
    ...(g.players[owner].recovery ?? []).map((r) => r.fleet),
  ])
    if (s.owner === owner) {
      const h = s.members.find((m) => m.captain === id);
      if (h) return { s, h };
    }
}

// Fictional flag officers. Each trade-off applies once per hull, alongside its captain.
export const admirals = {
  vane: {
    name: "Eleanor Vane",
    doctrine: "Heavy line",
    power: 4,
    speed: -1,
    ration: 0,
  },
  march: {
    name: "Silas March",
    doctrine: "Flying squadron",
    power: -3,
    speed: 1,
    ration: 0,
  },
  reed: {
    name: "Mara Reed",
    doctrine: "Long passage",
    power: -2,
    speed: 0,
    ration: 1,
  },
};
export type Admiral = keyof typeof admirals;
export const flag = (h: Hull) => (h.admiral ? admirals[h.admiral] : base);

export function cleanName(value: unknown) {
  if (typeof value !== "string") throw Error("Enter a name.");
  const name = value.trim().normalize("NFC").replace(/ +/g, " ");
  // Names are also used in map labels, HTML attributes and journal entries.
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .’'-]{0,29}$/u.test(name))
    throw Error(
      "Use 1–30 letters, numbers, spaces, periods, apostrophes or hyphens. Start with a letter or number.",
    );
  return name;
}

export function commandRegistry(g: Game, s: Fleet, a: Order) {
  if (a.type === "renameFleet") {
    s.name = cleanName(a.name);
    return;
  }
  const h = s.members.find((m) => m.serial === a.serial);
  if (!Number.isInteger(a.serial) || !h)
    throw Error("Select a ship in this fleet.");
  if (a.type === "renameShip") {
    if (a.name === "") delete h.name;
    else h.name = cleanName(a.name);
    return;
  }
  if (a.captain === null) {
    delete h.captain;
    return;
  }
  if (typeof a.captain !== "string" || !Object.hasOwn(officers, a.captain))
    throw Error("Unknown officer.");
  if (posting(g, s.owner, a.captain))
    throw Error("Relieve that captain from the current ship first.");
  h.captain = a.captain;
}
