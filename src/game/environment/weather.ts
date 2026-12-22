import {
  type Game,
  type Storm,
  type Fleet,
  type Hull,
  W,
  H,
  cell,
  homes,
  land,
  dist,
  rng,
  weatherAt,
  specs,
  emptyService,
} from "../core/world.js";
import { journal } from "../core/sight.js";
import { bonus } from "../fleet/captains.js";

export const sheltered = (g: Game, p: number) =>
  g.ports.some((o) => o.level > 0 && dist(o.p, p) === 1);
export const stormRisk = (g: Game, p: number, h: Hull) =>
  (sheltered(g, p) ? 10 : 40) * bonus(h).risk;
export const phase = (g: Game, b: Storm) =>
  b.starts > g.turn ? "Brewing" : "Storm";
export function warning(g: Game, s: Fleet) {
  const b = weatherAt(g, s.p);
  if (!b) return "";
  const risks = s.members.map((h) => stormRisk(g, s.p, h));
  const low = Math.min(...risks),
    high = Math.max(...risks);
  return (
    (b.starts > g.turn ? "Storm next turn" : "Storm through turn " + b.ends) +
    " · " +
    (sheltered(g, s.p) ? "Sheltered" : "Exposed") +
    " · " +
    (low === high ? low : low + "–" + high) +
    "% risk per ship"
  );
}

// Seed each turn independently. Opening the ledger or reloading cannot reroll
// the forecast. Coastal bias uses public starting regions, never hidden fleets.
export function forecast(g: Game) {
  const storms = (g.storms = (g.storms ?? []).filter((b) => b.ends >= g.turn));
  const random = rng((g.seed ^ Math.imul(g.turn, 0x9e3779b1)) >>> 0);
  const weather = g.rules?.weather ?? "normal";
  if (weather === "calm") {
    g.storms = [];
    return;
  }
  const chance = { rare: 0.14, normal: 0.48, severe: 0.92 }[weather];
  if (
    storms.length < (weather === "severe" ? 5 : 3) &&
    ((!storms.length && weather !== "rare") || random() < chance)
  ) {
    for (let attempt = 0; attempt < 24; attempt++) {
      const [x, y] = homes[Math.floor(random() * homes.length)];
      const coastal = random() < 0.65;
      const p = coastal
        ? cell(
            x + Math.floor(random() * 15) - 7,
            y + Math.floor(random() * 15) - 7,
          )
        : cell(Math.floor(random() * W), Math.floor(random() * H));
      const radius = 4 + Math.floor(random() * 3);
      if (
        land(g, p) ||
        storms.some((b) => dist(p, b.p) <= radius + b.radius + 1)
      )
        continue;
      storms.push({ p, radius, starts: g.turn + 1, ends: g.turn + 3 });
      break;
    }
  }
  for (const s of g.ships) {
    const b = weatherAt(g, s.p);
    if (b && b.starts >= g.turn)
      journal(g, "Turn " + g.turn + " · " + s.name + " · " + warning(g, s), [
        s.owner,
      ]);
  }
}

// One check per hull at turn end, even if the player split a voyage into
// several orders. Like coastal fire, weather can cripple but never delete a ship.
export function weatherDamage(g: Game) {
  for (const s of g.ships) {
    const storm = weatherAt(g, s.p);
    if (!storm || storm.starts > g.turn) continue;
    const losses: string[] = [];
    for (const h of s.members) {
      const service = (h.service ??= emptyService());
      service.stormTurns = (service.stormTurns ?? 0) + 1;
      const roll = rng(
        g.seed ^
          Math.imul(g.turn, 0x9e3779b1) ^
          Math.imul(h.serial!, 0x85ebca6b),
      );
      if (100 * roll() >= stormRisk(g, s.p, h)) continue;
      const loss = Math.min(h.hp - 1, 6 + Math.floor(roll() * 9));
      if (loss <= 0) continue;
      h.hp -= loss;
      service.stormLoss = (service.stormLoss ?? 0) + loss;
      losses.push(
        (h.name ?? specs[h.kind].name + " №" + h.serial) + " −" + loss + " HP",
      );
    }
    if (losses.length)
      journal(
        g,
        "Turn " +
          g.turn +
          " · Storm damage · " +
          s.name +
          " · " +
          losses.join(", "),
        [s.owner],
      );
  }
}
