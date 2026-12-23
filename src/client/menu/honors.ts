import { esc } from "../ui/ui.js";
import { shipRank } from "../../game/fleet/refit.js";
import { officers } from "../../game/fleet/captains.js";
import {
  type Hull,
  specs,
  type Game,
  factions,
  ports,
  fleet,
} from "../../game/core/world.js";
import { options, settings, type Rules } from "../../game/core/campaign.js";

const key = "blackwake-honors";
type RecordEntry = {
  id: string;
  seat: number;
  winner: number;
  turn: number;
  ports: number;
  ships: number;
  veteran?: string;
  victories: number;
  cargo: number;
  rules: Rules;
  seed?: number;
};
function veteran(ships: Hull[]) {
  const wins = (h: Hull) => h.service?.wins ?? 0;
  const h = ships
    .sort(
      (a, b) =>
        wins(b) - wins(a) ||
        b.xp - a.xp ||
        shipRank(b) - shipRank(a) ||
        (b.service?.sailed ?? 0) - (a.service?.sailed ?? 0),
    )
    .at(0);
  if (!h) return;
  const first = h.service?.battles?.at(-1);
  const notes = [
    (h.name ?? specs[h.kind].name) + " №" + h.serial,
    "Rank " + shipRank(h),
    h.xp + " XP",
    wins(h) + " wins",
  ];
  if (h.captain) notes.push(officers[h.captain].name);
  if (first)
    notes.push(`First action on turn ${first.turn} against ${first.opponent}`);
  return notes.join(" · ");
}
export function result(
  g: Game,
  seat: number,
  id: string,
  seed?: number,
): RecordEntry | undefined {
  if (g.practice || g.winner === undefined) return;
  const p = g.players[seat];
  const ships = [
    ...fleet(g, seat),
    ...(p.recovery ?? []).map((j) => j.fleet),
  ].flatMap((s) => s.members);
  return {
    id,
    seat,
    winner: g.winner,
    turn: g.turn,
    ports: ports(g, seat).length,
    ships: ships.length,
    veteran: veteran(ships),
    victories: p.victories ?? 0,
    cargo: p.delivered ?? 0,
    rules: settings(g.rules ?? { events: "off" }),
    seed,
  };
}
function valid(v: RecordEntry | null | undefined): v is RecordEntry {
  const number = (n: number) => Number.isSafeInteger(n) && n >= 0;
  return (
    !!v &&
    typeof v.id === "string" &&
    [v.seat, v.winner, v.turn, v.ports, v.ships, v.victories, v.cargo].every(
      number,
    ) &&
    factions[v.seat] &&
    factions[v.winner] &&
    (v.seed === undefined || (number(v.seed) && v.seed <= 0xffffffff))
  );
}
export function honors(): RecordEntry[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(list))
      return list
        .filter(valid)
        .slice(0, 24)
        .map((v) => ({ ...v, rules: settings(v.rules) }));
  } catch {}
  return [];
}
export function record(entry?: RecordEntry) {
  if (!entry) return;
  const list = honors();
  if (list.some((v) => v.id === entry.id)) return;
  try {
    localStorage.setItem(key, JSON.stringify([entry, ...list].slice(0, 24)));
  } catch {}
}
export function summary(v: RecordEntry) {
  return `<div class="recordStats"><b>${v.ports} ports</b><b>${v.ships} ships</b>
    <b>${v.victories} naval wins</b><b>${v.cargo} delivered</b></div>${typeof v.veteran === "string" ? `<p class="veteran"><b>Distinguished crew</b><br>${esc(v.veteran)}</p>` : ""}`;
}
export function hall() {
  const list = honors();
  const wins = list.filter((v) => v.seat === v.winner);
  const best = Math.min(...wins.map((v) => v.turn));
  return (
    `<h2>Hall of Fame</h2>` +
    (list.length
      ? `<p>${wins.length} victories in ${list.length} campaigns${wins.length ? " · Fastest win on turn " + best : ""}</p>
    <p>Last 24 results on this device. Replay a solo map to try a new strategy.</p>` +
        list
          .map(
            (v, n) => `<section class="honor">
      <small>${options.difficulty[v.rules.difficulty]} · ${options.goal[v.rules.goal]} · Turn ${v.turn}</small>
      <h3 style="color:${factions[v.seat].color}">${factions[v.seat].name}</h3>
      <strong>${v.seat === v.winner ? "Victory" : "Defeat by " + factions[v.winner].name}</strong>
      ${summary(v)}
      ${v.seed === undefined ? "" : `<button class="wide" data-menu="replay-${n}">Replay map · Seed ${v.seed}</button>`}
    </section>`,
          )
          .join("")
      : "<p>Finish a campaign to record your faction, fleet and final results here. Battle simulator exercises are excluded.</p>" +
        '<button class="gold wide" data-menu="new">New campaign</button>')
  );
}
