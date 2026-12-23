import {
  type Game,
  type Kind,
  type Fleet,
  type Duel,
  type Player,
  stats,
  odds,
} from "../core/world.js";
export type OddsPoint = [seconds: number, chance: number];
export type ShipOutcome = {
  kind: Kind;
  name?: string;
  captain?: import("../fleet/captains.js").Officer;
  serial?: number;
  start: number;
  end: number;
  shots: number;
  hits: number;
  damage: number;
  lostAt?: number;
  recovery?: "Retreated" | "Rescued";
};
export type BattleReport = {
  id: number;
  turn: number;
  manual: boolean;
  withdrew?: boolean;
  seconds: number;
  rounds?: number;
  winner: number;
  sides: {
    name: string;
    owner: number;
    admiral?: import("../fleet/captains.js").Admiral;
    ships: ShipOutcome[];
  }[];
  track: OddsPoint[];
  loot: { gold: number; food: number; xp: number };
};
import { tier } from "../fleet/research.js";
export const rewards = (
  w: Fleet,
  manual: boolean,
  p?: Player,
  survivors = w.members.length,
) => ({
  gold:
    (manual ? 150 : 75) +
    (w.owner === 0 ? 25 : 0) +
    (p?.research?.doctrine === "raiders" && survivors <= 2 ? 60 : 0),
  food: (manual ? 35 : 15) + (p ? 10 * tier(p, "logistics") : 0),
  xp:
    (manual ? 40 : 20) +
    (w.honors?.includes("hunt") ? 10 : 0) +
    (p?.research?.doctrine === "confederacy" ? 15 : 0),
});
export function sampleOdds(d: Duel, ships: Fleet[], final = false) {
  const b = d.live!;
  const time = Math.round((150 - Math.max(0, b.time)) * 100) / 100;
  const track = (d.track ??= [[0, odds(ships[0], ships[1])]]);
  if (!final && Math.floor(time) <= Math.floor(track.at(-1)![0])) return;
  const current = ships.map((s, side) => ({
    ...s,
    members: b.units.filter((u) => u.side === side && u.hp > 0),
  }));
  const chance = odds(current[0], current[1]);
  if (track.at(-1)![0] === time) track.at(-1)![1] = chance;
  else track.push([time, chance]);
}
// Snapshot both manifests before removing casualties and awarding experience.
// A quick resolution has no simulated salvos, so it has no tactical timeline.
export function recordBattle(
  g: Game,
  ships: Fleet[],
  winner: number,
  resolution?: { hp: number[][]; withdrew?: boolean },
) {
  const d = g.duel,
    b = d?.live;
  const report: BattleReport = {
    id: ships[1 - winner].id,
    turn: g.turn,
    manual: !!b,
    rounds: d?.salvo?.round,
    withdrew: resolution?.withdrew,
    winner,
    seconds: b ? Math.round((150 - Math.max(0, b.time)) * 100) / 100 : 0,
    track: d?.track ?? [[0, odds(ships[0], ships[1])]],
    loot: { gold: 0, food: 0, xp: 0 },
    sides: ships.map((s, j) => ({
      owner: s.owner,
      name: s.name,
      admiral: s.members[0].admiral,
      ships:
        d?.salvo?.boards[j].ships ??
        s.members.map((h, slot) => {
          const u = b?.units.find((v) => v.side === j && v.slot === slot);
          return {
            kind: h.kind,
            name: h.name,
            captain: h.captain,
            serial: h.serial,
            start: h.hp,
            end: u?.hp ?? resolution!.hp[j][slot],
            shots: u?.service?.shots ?? 0,
            hits: u?.service?.hits ?? 0,
            damage: u?.service?.damage ?? 0,
            lostAt:
              !u || u.hp || u.sankAt === undefined
                ? undefined
                : Math.max(0, 150 - u.sankAt),
          };
        }),
    })),
  };
  const w = ships[winner];
  const survivors = w.members.filter(
    (_, slot) => report.sides[winner].ships[slot].end > 0,
  );
  report.loot = rewards(
    w,
    !!b || !!d?.salvo,
    g.players[w.owner],
    survivors.length,
  );
  if (!g.ports.some((o) => o.owner === w.owner && !o.siege)) {
    report.loot.food = Math.min(
      report.loot.food,
      Math.max(0, stats({ members: survivors }).cap - w.food),
    );
  }
  if (!ships.some((s) => g.players[s.owner].human)) return report;
  (g.reports ??= []).unshift(report);
  // Keep a private five-battle archive per participant.
  const counts = g.players.map(() => 0);
  g.reports = g.reports.filter((r) => {
    let keep = false;
    for (const side of r.sides)
      if (g.players[side.owner].human && ++counts[side.owner] <= 5) keep = true;
    return keep;
  });
  return report;
}
