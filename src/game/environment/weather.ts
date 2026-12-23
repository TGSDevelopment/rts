import {
  type Game,
  type Storm,
  type Fleet,
  type Hull,
  W,
  H,
  cell,
  col,
  row,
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

const sheltered = (g: Game, p: number) =>
  g.ports.some((o) => o.level > 0 && dist(o.p, p) === 1);
export const stormRisk = (g: Game, p: number, h: Hull) =>
  (sheltered(g, p) ? 10 : 40) * bonus(h).risk;
export const phase = (g: Game, b: Storm) =>
  b.starts > g.turn ? "Brewing" : "Storm";
// Two hexes along an axis preserve row parity on the offset grid.
// The first active turn always matches the published brewing area.
const bearings = [
  [2, 0],
  [1, 2],
  [-1, 2],
  [-2, 0],
  [-1, -2],
  [1, -2],
];
function eye(b: Storm, turn: number) {
  return b.track?.[turn - b.starts] ?? b.p;
}
export function nextEye(g: Game, b: Storm) {
  if (g.turn >= b.ends) return undefined;
  return eye(b, g.turn + 1);
}
export function course(g: Game, b: Storm) {
  const next = nextEye(g, b);
  if (next === undefined) return "Clears next turn";
  if (!b.track) return "Stationary";
  const to = next === b.p ? b.track[1] : next;
  const north = row(to) < row(b.p) ? "N" : row(to) > row(b.p) ? "S" : "";
  const direction = north + (col(to) > col(b.p) ? "E" : "W");
  return (
    direction +
    " to " +
    (col(to) + 1) +
    ", " +
    (row(to) + 1) +
    " on T" +
    Math.max(g.turn + 1, b.starts + 1)
  );
}
export function incoming(g: Game, p: number) {
  return g.storms?.find((b) => {
    const next = nextEye(g, b);
    return (
      next !== undefined &&
      next !== b.p &&
      dist(p, next) <= b.radius &&
      dist(p, b.p) > b.radius
    );
  });
}
function path(g: Game, p: number, random: () => number) {
  if (random() < 0.4) return undefined;
  const [dx, dy] = bearings[Math.floor(random() * bearings.length)];
  const track = [p];
  for (let step = 1; step <= 2; step++) {
    const x = col(p) + step * dx,
      y = row(p) + step * dy;
    if (x < 0 || x >= W || y < 0 || y >= H || land(g, cell(x, y)))
      return undefined;
    track.push(cell(x, y));
  }
  return track;
}
function overlaps(b: Storm, other: Storm) {
  for (let t = b.starts - 1; t <= Math.min(b.ends, other.ends); t++) {
    if (dist(eye(b, t), eye(other, t)) <= b.radius + other.radius + 1)
      return true;
  }
  return false;
}
export function exposure(g: Game, s: Fleet) {
  const b = weatherAt(g, s.p) ?? incoming(g, s.p);
  if (!b) return;
  const risks = s.members.map((h) => stormRisk(g, s.p, h));
  const low = Math.min(...risks),
    high = Math.max(...risks);
  return {
    storm: b,
    next: b.starts > g.turn || dist(s.p, b.p) > b.radius,
    risk: (low === high ? low : low + "–" + high) + "%",
  };
}
export function warning(g: Game, s: Fleet) {
  const alert = exposure(g, s);
  if (!alert) return "";
  return (
    (alert.next ? "Storm next turn" : "Storm · " + course(g, alert.storm)) +
    " · " +
    (sheltered(g, s.p) ? "Sheltered" : "Exposed") +
    " · " +
    alert.risk +
    " risk per ship"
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
  for (const b of storms) b.p = eye(b, g.turn);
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
      if (land(g, p)) continue;
      const candidate: Storm = {
        p,
        radius,
        starts: g.turn + 1,
        ends: g.turn + 3,
      };
      const track = path(g, p, random);
      if (track) candidate.track = track;
      if (storms.some((b) => overlaps(candidate, b))) continue;
      storms.push(candidate);
      break;
    }
  }
  for (const s of g.ships) {
    const b = weatherAt(g, s.p);
    if ((b && b.starts >= g.turn) || incoming(g, s.p))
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
