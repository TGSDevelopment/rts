import {
  type Fleet,
  type Game,
  type Hull,
  dist,
  emptyService,
  maxHull,
  openPorts,
  ports,
  stats,
  has,
} from "../core/world.js";
import { berth } from "../islands/colony.js";
import { effect, shipRank } from "../fleet/refit.js";
import { recordBattle, type ShipOutcome } from "./reports.js";

export const returnDelay = 2;
const sound = (h: Hull) => h.hp >= 0.35 * maxHull(h);
export function rescuePlan(g: Game, s: Fleet) {
  const home = ports(g, s.owner).length > 0;
  const escorts = g.ships.filter(
    (v) => v !== s && v.owner === s.owner && dist(v.p, s.p) === 1,
  );
  const gear = (v: Fleet) =>
    v.members.reduce((n, h) => n + effect(h, "tow"), 0);
  const support =
    gear(s) +
    escorts.reduce((n, v) => n + (has(v, "supply") ? 2 : 1) + gear(v), 0);
  return {
    home,
    support,
    boats: Math.ceil(s.members.length / 2),
    critical: s.members.filter((h) => !sound(h)).length,
  };
}

// Ship's boats can save a sound hull. A cripple needs a tow from another ship.
// Allocate limited places to the most developed hulls, breaking ties by XP.
function rescued(g: Game, s: Fleet, results: ShipOutcome[]) {
  const plan = rescuePlan(g, s),
    saved = new Set<Hull>();
  if (!plan.home) return saved;
  let boats = plan.boats,
    tows = plan.support + results.filter((r) => r.end > 0).length;
  const wrecks = s.members
    .filter((_, j) => !results[j].end)
    .sort(
      (a, b) =>
        shipRank(b) - shipRank(a) || b.xp - a.xp || maxHull(b) - maxHull(a),
    );
  for (const h of wrecks) {
    if (sound(h) && boats > 0) boats--;
    else if (tows > 0) tows--;
    else continue;
    saved.add(h);
  }
  return saved;
}
function remember(h: Hull, r: ShipOutcome, turn: number, opponent: string) {
  const log = (h.service ??= emptyService());
  log.shots += r.shots;
  log.hits += r.hits;
  log.damage += r.damage;
  const battles = (log.battles ??= []);
  battles.unshift({
    turn,
    opponent,
    captain: h.captain,
    admiral: h.admiral,
    hp: r.end,
    fate: r.recovery ?? "Victory",
    damage: r.damage,
  });
  // Keep the maiden engagement even on very long campaigns.
  if (battles.length > 12) battles.splice(11, 1);
}

function recover(g: Game, s: Fleet, members: Hull[], won: boolean) {
  const fleet: Fleet = {
    id: g.next++,
    owner: s.owner,
    name: s.name + (won ? " · Salvage" : ""),
    members,
    mp: 0,
    p: s.p,
    steps: won ? 0 : s.steps,
    trail: [],
    food: 0,
  };
  if (!won) {
    // A retreat preserves the fleet's command. A salvage detachment is independent.
    fleet.navy = s.navy;
    fleet.history = s.history;
    fleet.honors = s.honors;
    fleet.voyage = s.voyage;
    fleet.food = Math.min(Math.floor(s.food / 2), stats(fleet).cap);
  }
  (g.players[s.owner].recovery ??= []).push({
    fleet,
    ready: g.turn + returnDelay,
  });
}

export function settleBattle(
  g: Game,
  ships: Fleet[],
  winner: number,
  resolution?: { hp: number[][]; withdrew?: boolean },
) {
  const report = recordBattle(g, ships, winner, resolution);
  for (const [side, s] of ships.entries()) {
    const won = side === winner,
      results = report.sides[side].ships;
    const saved = rescued(g, s, results),
      returning: Hull[] = [];
    const canRetreat = ports(g, s.owner).length > 0;
    if (s.training) {
      delete s.training;
      delete s.autoNote;
    }
    const active = s.members.filter((h, j) => {
      const r = results[j];
      if (!r.end && saved.has(h)) r.recovery = "Rescued";
      if (r.end && !won && canRetreat) r.recovery = "Retreated";
      if (r.recovery) {
        h.hp = r.end || Math.ceil(0.15 * maxHull(h));
        if (!report.withdrew) h.xp += 10;
        returning.push(h);
      } else if (won && r.end) h.hp = r.end;
      else return false;
      remember(h, r, g.turn, ships[1 - side].name);
      return !r.recovery;
    });
    if (returning.length) recover(g, s, returning, won);
    if (won) {
      s.members = active;
      s.food = Math.min(s.food, stats(s).cap);
    }
  }
}

export function returnFleets(
  g: Game,
  notify: (msg: string, owner: number) => void,
) {
  for (const [i, p] of g.players.entries()) {
    if (!p.recovery) continue;
    p.recovery = p.recovery.filter(({ fleet: s, ready }) => {
      if (g.turn < ready) return true;
      const harbors = openPorts(g, i).sort(
        (a, b) => dist(s.p, a.p) - dist(s.p, b.p),
      );
      for (const o of harbors) {
        const q = berth(g, o);
        if (q === undefined) continue;
        s.p = q;
        g.ships.push(s);
        notify(s.name + " returned to " + o.name + " for repairs.", i);
        return false;
      }
      return true;
    });
  }
}
