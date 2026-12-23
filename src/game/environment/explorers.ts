import {
  type Game,
  type Fleet,
  type Port,
  rng,
  dist,
  land,
  factions,
  emptyService,
  col,
  row,
} from "../core/world.js";
import { announceIsland, visible } from "../core/sight.js";
import { site } from "../islands/strategy.js";

const finds = {
  bullion: {
    story: "Divers found a pay chest in the shallows.",
    gold: 240,
    wood: 0,
  },
  wreck: {
    story: "A stranded convoy left oak beams and coin ashore.",
    gold: 120,
    wood: 70,
  },
  cache: {
    story: "Surveyors uncovered a smuggler’s cache.",
    gold: 180,
    wood: 35,
  },
};
export function bounty(g: Game) {
  const d = g.discovery!;
  const { gold, wood } = finds[d.find];
  return (
    gold +
    " gold" +
    (wood ? " and " + wood + " timber" : "") +
    " through turn " +
    d.until
  );
}
export function report(g: Game) {
  const d = g.discovery!,
    o = land(g, d.p)!;
  return (
    site(o).name +
    " · " +
    site(o).effect +
    ". " +
    finds[d.find].story +
    " First outpost earns " +
    bounty(g) +
    "."
  );
}

// Prefer shores that several captains can reach, away from existing settlements.
// Survey existing coastline so live convoys and ships never acquire land beneath them.
function survey(g: Game, random: () => number) {
  const charted = new Set(g.players.flatMap((_, i) => [...visible(g, i)]));
  const towns = g.ports.filter((o) => o.owner >= 0);
  const candidates = g.ports.filter(
    (o) =>
      o.owner < 0 &&
      !o.surveyed &&
      !charted.has(o.p) &&
      towns.every((t) => dist(t.p, o.p) >= 8),
  );
  if (new Set(towns.map((o) => o.owner)).size < 2) return;
  const scored = candidates.map((o) => {
    const arrivals = g.players
      .map((_, i) =>
        Math.min(
          ...towns.filter((t) => t.owner === i).map((t) => dist(t.p, o.p)),
        ),
      )
      .sort((a, b) => a - b);
    // Favour contested waters, especially when the first survey draws the
    // four starting fleets out of their corners.
    const furthest = arrivals.filter(Number.isFinite).at(-1)!;
    const score = furthest + (furthest - arrivals[0]) * 1.4 + random() * 12;
    return { o, score };
  });
  return scored.sort((a, b) => a.score - b.score).at(0)?.o;
}

export function discoveries(g: Game) {
  const active = g.discovery;
  if (active && g.turn > active.until) {
    const o = land(g, active.p);
    if (o)
      announceIsland(
        g,
        o,
        "The find on " +
          o.name +
          " has been salvaged. The island remains open for settlement.",
      );
    delete g.discovery;
  }
  if (g.discovery || g.practice || g.turn % 10 !== 4 + ((g.seed >>> 0) % 3))
    return;
  const random = rng(g.seed ^ Math.imul(g.turn, 0x31cfb7));
  const o = survey(g, random);
  if (!o) return;
  o.surveyed = true;
  const types = ["bullion", "wreck", "cache"] as const;
  g.discovery = {
    p: o.p,
    announced: g.turn,
    until: g.turn + 7,
    find: types[Math.floor(random() * types.length)],
  };
  announceIsland(
    g,
    o,
    "Explorers report " +
      o.name +
      " (" +
      (col(o.p) + 1) +
      ", " +
      (row(o.p) + 1) +
      "). " +
      report(g),
  );
}

export function collectFind(g: Game, s: Fleet, o: Port) {
  const d = g.discovery;
  if (!d || d.p !== o.p || g.turn > d.until) return;
  const { gold, wood } = finds[d.find],
    player = g.players[s.owner];
  player.gold += gold;
  player.wood += wood;
  for (const h of s.members) {
    const log = (h.service ??= emptyService());
    (log.discoveries ??= []).push({ turn: g.turn, island: o.name });
  }
  announceIsland(
    g,
    o,
    factions[s.owner].name +
      " won the race to " +
      o.name +
      " and recovered " +
      gold +
      " gold" +
      (wood ? " and " + wood + " timber" : "") +
      ".",
  );
  delete g.discovery;
}
