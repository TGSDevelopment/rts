import { type Game, land } from "../../../game/core/world.js";
import { news, ready } from "../../../game/diplomacy/dispatches.js";
export function dispatchView(g: Game, i: number) {
  const p = g.players[i],
    d = p.dispatch;
  const archive = p.chronicle?.length
    ? `<details class="chronicle"><summary>Campaign history · ${p.chronicle.length}</summary>${p.chronicle.map((v) => `<p><b>Turn ${v.turn}</b>${v.text}</p>`).join("")}</details>`
    : "";
  if (!d) return archive;
  const o = land(g, d.port);
  if (!o || o.owner !== i) return archive;
  const entry = news[d.kind],
    locked = g.paused || p.done || o.siege || g.winner !== undefined;
  return `<div class="dispatch">
 <div class="commandHead"><small>${o.name} · Turn ${g.turn}</small><h2>${entry.title}</h2></div>
 <p>${entry.story}</p>
 <b>${d.funded ? "Report due on turn " + d.due : "Choose before turn " + d.due}</b>
 <div class="terms"><div><strong>Conditions</strong><p>${entry.condition} ${d.funded ? "Checked on turn " + d.due + "." : "Checked three turns after funding."}</p></div><div><strong>Reward</strong><p>${entry.reward}.</p></div></div>
 ${o.siege ? "<p>Orders suspended during the siege.</p>" : !d.funded && p.gold < entry.cost ? "<p>Funding requires " + (entry.cost - p.gold) + " more gold.</p>" : ""}
 ${
   d.funded
     ? `<p>${ready(o, d) ? "Requirement currently met" : "Requirement outstanding"}</p>`
     : `<button class="gold" data-act="fund-${d.opened}" ${locked || p.gold < entry.cost ? "disabled" : ""}>${entry.project} · −${entry.cost} gold</button>
 <button data-act="decline-${d.opened}" ${locked ? "disabled" : ""}>${entry.relief} · +${entry.gold} gold</button>`
 }
 <button data-act="port-${d.port}">Visit ${o.name}</button></div>${archive}`;
}
