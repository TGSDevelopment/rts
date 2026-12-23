import { admirals, officers } from "../../../game/fleet/captains.js";
import {
  type Game,
  type Port,
  type Fleet,
  land,
  specs,
  factions,
} from "../../../game/core/world.js";
import {
  charters,
  type Charter,
  docked,
  progress,
  accepts,
  voyageUnlock,
  branches,
  defenses,
  battery,
  coastalLevel,
  coastalLimit,
  defenseCost,
} from "../../../game/islands/strategy.js";
import { returnDelay } from "../../../game/combat/recovery.js";
import {
  type BattleReport,
  type ShipOutcome,
} from "../../../game/combat/reports.js";
import { amount, cost } from "../widgets/resources.js";
import { miniature } from "../widgets/logbook.js";

export function scene(n: number) {
  return `<div class="seascape" aria-hidden="true"><div style="background-position:${(n % 2) * 100}% ${Math.floor(n / 2) * 50}%"></div></div>`;
}
function metric(label: string, value: string | number) {
  return `<div><small>${label}</small><strong>${value}</strong></div>`;
}
export function campaigns(g: Game, s: Fleet) {
  const voyage = s.voyage,
    home = docked(g, s),
    locked = g.players[s.owner].done || g.paused;
  const reward = cost({ gold: 240, wood: 55 });
  const list = Object.keys(charters) as Charter[];
  return `<div class="charterHead"><span>${voyage ? charters[voyage.kind].title + " · " + progress(g, s) : home ? "Moored · Choose a campaign for this fleet" : "Sail to a friendly port to start or finish a campaign"}</span><span>Return reward &nbsp; ${reward} &nbsp; or &nbsp; 60 XP per ship</span></div>
 <div class="charters">${list
   .map((k, j) => {
     const c = charters[k],
       v = voyage?.kind === k ? voyage : undefined,
       done = s.honors?.includes(k);
     const ready = v && voyageUnlock(s);
     const disabled = locked || !home || !!voyage || !accepts(s, k);
     return `<section class="contract ${v ? "current" : ""}"><div class="cover">${scene(j)}<small>${done ? "✓ Completed" : v ? "Underway · Turn " + v.start : c.role}</small><h2>${c.title}</h2></div>
 <div class="briefing"><p>${v ? c.objective : c.story}</p><div class="honor">${done ? "Active" : "Fleet honor"} · ${c.perk}</div>
 ${
   v
     ? `<div class="legs">${Array.from({ length: c.goal }, (_, n) => `<span class="${v.count > n ? "met" : ""}"></span>`).join("")} ${v.count} / ${c.goal}</div>
 ${v.islands.map((p) => land(g, p)?.name).join(" · ")}
 ${!ready && !accepts(s, k) ? "Restore the required ship class to continue." : ""}
 <div class="charterOrders">${ready ? `<button class="gold" data-act="commend-0" ${!home || locked ? "disabled" : ""}>${reward}</button><button data-act="commend-1" ${!home || locked ? "disabled" : ""}>60 XP per ship</button>` : `<span>${c.requires}</span><button data-act="abandon" ${locked ? "disabled" : ""}>Abandon campaign</button>`}</div>`
     : `<div class="charterOrders"><span>${done ? "Honor earned" : c.requires}</span>${done ? "" : `<button class="${disabled ? "" : "gold"}" data-act="charter-${k}" ${disabled ? "disabled" : ""}>Start campaign</button>`}</div>`
 }
 </div></section>`;
   })
   .join("")}</div>`;
}

export function fortifications(g: Game, o: Port) {
  const b = battery(o, g.turn),
    wallet = g.players[o.owner],
    limit = coastalLimit(o);
  return `<div class="battery"><div class="cover">${scene(4)}<small>Coastal defenses</small><h2>${o.level === 2 ? "Naval fortress" : "Outpost guns"}</h2></div>
 <div><div class="readings">${metric("Battery", b.strength + " / " + b.max)}${metric("Damage", b.damage)}${metric("Reach", b.range + " hex")}${metric("Recovery", "+" + b.recovery + " / turn")}</div>
 <p>${b.silent ? "Silenced through turn " + o.silenced + "." : "Fires on the nearest hostile fleet each turn and on any fleet storming the shore."} ${limit === 2 ? "Upgrade to a base for tier III." : ""}</p></div></div>
 <div class="boughs">${branches
   .map((k) => {
     const d = defenses[k],
       level = coastalLevel(o, k),
       c = defenseCost(o, k);
     const disabled =
       wallet.done || g.paused || wallet.gold < c.gold || wallet.wood < c.wood;
     return `<section><h3>${d.name}</h3><p>${d.description}</p>
 ${d.tiers.map((name, n) => `<div class="rung ${level > n ? "installed" : level === n && n < limit ? "available" : ""}"><b>${["I", "II", "III"][n]}</b>${name}<span>${level > n ? "✓" : n >= limit ? "Base only" : level === n ? "Next" : "Locked"}</span></div>`).join("")}
 ${level < limit ? `<button class="gold wide" data-act="defense-${o.p}-${k}" ${disabled ? "disabled" : ""}>Build ${cost(c, wallet)}</button>` : `<center>${level === 3 ? "Fully upgraded" : "Base required for tier III"}</center>`}
 </section>`;
   })
   .join("")}</div>`;
}
const percent = (n: number, total: number) =>
  total ? Math.round((n * 100) / total) + "%" : "—";
function oddsChart(r: BattleReport, side: number) {
  if (r.rounds || r.withdrew) return "";
  const points = r.track.map(([t, p]) => ({
    t,
    p: side ? 100 - p : p,
    x: 44 + (740 * t) / Math.max(0.01, r.seconds),
  }));
  const first = points[0].p;
  if (!r.manual || points.length < 2)
    return `<div class="quickOdds"><strong>${first}%</strong><div><h3>Your opening win chance</h3><div class="oddsBar"><div style="width:${first}%"></div></div>Fast resolution uses one roll. Only manual battles record a timeline.</div></div>`;
  const line = points
    .map(({ p, x }) => x.toFixed(1) + "," + (116 - p))
    .join(" ");
  const low = Math.min(...points.map((t) => t.p)),
    last = points.at(-1)!;
  return `<figure class="chart battleOdds"><figcaption>Your estimated win chance <span>Opening ${first}% &nbsp; · &nbsp; Low ${low}% &nbsp; · &nbsp; Final ${last.p}%</span></figcaption>
 <svg viewBox="0 0 808 146" role="img" aria-label="Win chance over ${r.seconds} seconds, starting at ${first} percent and ending at ${last.p} percent">
 <defs><linearGradient id="oddsFill" x2="0" y2="1"><stop stop-color="#75debb" stop-opacity=".5"/><stop offset="1" stop-color="#75debb" stop-opacity=".02"/></linearGradient></defs>
 ${[0, 50, 100].map((p) => `<text x="37" y="${120 - p}" text-anchor="end">${p}%</text><path d="M44 ${116 - p}h740" stroke="#b3cabf55" stroke-dasharray="${p === 50 ? "5 4" : "0"}"/>`).join("")}
 ${[0, 1, 2, 3, 4].map((n) => `<text x="${44 + 185 * n}" text-anchor="middle" y="137">${+((n * r.seconds) / 4).toFixed(1)}s</text>`).join("")}
 <polygon points="44,116 ${line} 784,116" fill="url(#oddsFill)"/><polyline fill="none" stroke="#94e4c7" stroke-width="2.6" points="${line}"/>
 ${r.sides.map((s, j) => s.ships.map((h) => (h.lostAt === undefined ? "" : `<path d="M${44 + (740 * h.lostAt) / Math.max(0.01, r.seconds)} 116l-4 -7h8z" fill="${j === side ? "#fc997c" : "#ebcb88"}"/>`)).join("")).join("")}
 <circle cx="784" cy="${116 - last.p}" r="4" fill="#f0cd86"/><line class="cross" y1="12" y2="118"/>
 ${points
   .map(({ p, x, t }, n) => {
     const left = ((points[n - 1]?.x ?? x - 8) + x) / 2,
       right = ((points[n + 1]?.x ?? x + 8) + x) / 2;
     return `<rect class="hit" data-x="${x}" data-tip="${t}s · ${p}% win chance${r.sides
       .map((s, j) =>
         s.ships
           .filter(
             (h) =>
               h.lostAt !== undefined &&
               h.lostAt > (points[n - 1]?.t ?? -1) + 0.005 &&
               h.lostAt <= t + 0.005,
           )
           .map(
             (h) =>
               "&lt;br&gt;" +
               (j === side ? "Your " : "Enemy ") +
               (h.name ?? specs[h.kind].name) +
               " disabled",
           )
           .join(""),
       )
       .join("")}" x="${left}" y="10" width="${right - left}" height="113"/>`;
   })
   .join("")}</svg><div class="tip"></div>
 <p>Estimated each second from hull, power and supplies. <span style="color:#fc997c">▼ Yours disabled</span> &nbsp; <span style="color:#ebcb88">▼ Enemy disabled</span></p></figure>`;
}
export function reportLink(r: BattleReport, i: number) {
  const mine = r.sides[0].owner === i ? 0 : 1;
  return `<button class="archive wide" data-act="report-${r.id}">T${r.turn} · ${mine === r.winner ? "Victory" : "Defeat"} against ${r.sides[1 - mine].name} →</button>`;
}
function outcome(h: ShipOutcome, victor: boolean, r: BattleReport) {
  if (h.recovery)
    return (
      h.recovery +
      " · T" +
      (r.turn + returnDelay) +
      (r.withdrew ? "" : " · +10 XP")
    );
  if (h.end) return victor ? "Survived" : "Lost";
  return h.lostAt === undefined
    ? "Lost"
    : "Sunk · " + h.lostAt.toFixed(1) + "s";
}
export function debrief(r: BattleReport, i: number) {
  const mine = r.sides[0].owner === i ? 0 : 1,
    won = mine === r.winner,
    prize = r.loot;
  return `<div class="cover">${scene(5)}<small>Battle report &nbsp; / &nbsp; Turn ${r.turn} &nbsp; / &nbsp; ${r.rounds ? "Fog Salvo · " + r.rounds + " rounds" : r.manual ? "Manual · " + r.seconds + "s" : r.withdrew ? "Withdrawal" : "Fast resolution"}</small>
 <h1>${won ? "Victory" : "Defeat"}</h1>${r.sides[r.winner].name} defeated ${r.sides[1 - r.winner].name}${r.seconds >= 150 ? " at the time limit" : ""}</div>
 ${oddsChart(r, mine)}
 <div class="returns">${[mine, 1 - mine]
   .map((j) => {
     const side = r.sides[j],
       victor = j === r.winner;
     const ships = side.ships,
       shots = ships.reduce((a, h) => a + h.shots, 0),
       hits = ships.reduce((a, h) => a + h.hits, 0);
     const lost = ships.filter((h) => !h.recovery && !(victor && h.end)).length;
     return `<section><small>${factions[side.owner].name} · ${j === mine ? "You" : "Opponent"}${side.admiral ? " · Adm. " + admirals[side.admiral].name : ""}</small><h2>${side.name}</h2>
 <div class="readings">${metric("Ships lost", lost + " / " + ships.length)}${metric(
   "Hull left",
   ships.reduce((n, h) => n + h.end, 0),
 )}${r.manual || r.rounds ? metric("Hits / shots", hits + " / " + shots) + metric("Accuracy", percent(hits, shots)) : ""}</div>
 ${ships.map((h) => `<div class="returnShip">${miniature(h.kind)}<span>${h.name ?? specs[h.kind].name}${h.serial ? " #" + h.serial : ""}${h.captain ? `<small>${officers[h.captain].name}</small>` : ""}${r.manual || r.rounds ? `<small>${h.damage} damage dealt</small>` : ""}</span><span>${h.start} → ${h.end} HP<small>${outcome(h, victor, r)}</small></span></div>`).join("")}
 </section>`;
   })
   .join("")}</div>
 <footer><div>${won ? "You recovered" : "Enemy recovered"} &nbsp; ${amount("gold", prize.gold)} &nbsp; ${amount("food", prize.food)} &nbsp; +${prize.xp} XP per ship still afloat</div><button data-act="dismissReport" class="gold"></button></footer>`;
}
