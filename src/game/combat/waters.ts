import {
  type Arena,
  type Bank,
  type Fighter,
  type Game,
  type Ground,
  type Pos,
  dist,
  rough,
  rng,
} from "../core/world.js";

// Keep old helm coordinates valid in saved encounters, with sea room on all four sides.
export const field = { left: -360, right: 1560, top: -200, bottom: 920 };
export const edge = 42;
export const channel = {
  shoal: ["Coral shoals", "Shallows slow heavy hulls most"],
  mist: ["Mist banks", "Gun range falls by 35% in mist"],
  current: ["Tidal race", "Sail with the arrows for speed"],
} as const;

export function conditions(g: Game, b: Arena) {
  const ids = g.duel!.ids;
  const fleets = ids.map((id) => g.ships.find((s) => s.id === id)!);
  const seed =
    Math.imul(g.seed, 0x85ebca6b) ^
    Math.imul(g.turn, 0x9e3779b1) ^
    Math.imul(ids[0] + ids[1] * 397, 0x73ac41) ^
    Math.imul(fleets[0].p, 0x31cfb7);
  const random = rng(seed);
  const kinds: Ground[] = ["shoal", "mist", "current"];
  const weather = fleets.some((s) => rough(g, s.p));
  const reefs = g.ports.some(
    (o) => o.site === "reef" && fleets.some((s) => dist(o.p, s.p) <= 2),
  );
  const kind =
    g.practice?.waters ??
    (weather
      ? "mist"
      : reefs && random() < 0.28
        ? "shoal"
        : kinds[Math.floor(random() * kinds.length)]);
  b.wind =
    g.practice?.wind ??
    ((random() < 0.5 ? -1 : 1) * Math.PI) / 2 + (random() - 0.5) * 1.6;
  b.fog = g.practice?.fog ?? false;
  b.banks = [];
  // Stagger the opposing approach without ever placing a ship in a hazard.
  const offset = (random() - 0.5) * 146;
  for (const u of b.units)
    if (u.side) {
      u.y += offset;
      u.x += Math.sin(u.slot * 2 + offset) * 45;
    }
  if (kind === "open") return;
  const shift = (random() - 0.5) * 240;
  const direction = random() * 2 * Math.PI;
  for (const sign of [-1, 1]) {
    b.banks.push({
      kind,
      x: 600 + sign * (50 + random() * 100),
      y: 360 + shift + sign * (150 + random() * 65),
      radius: 104 + random() * 64,
      direction,
    });
  }
}
export function bankAt(b: Arena, p: Pos) {
  return b.banks?.find((a) => Math.hypot(a.x - p.x, a.y - p.y) < a.radius);
}
export function speedFactor(bank: Bank | undefined, u: Fighter) {
  if (bank?.kind === "current")
    return 1 + 0.42 * Math.cos(u.heading - bank.direction);
  if (bank?.kind !== "shoal") return 1;
  return {
    scout: 0.9,
    brig: 0.73,
    frigate: 0.6,
    line: 0.45,
    supply: 0.76,
    trade: 0.76,
  }[u.kind];
}
