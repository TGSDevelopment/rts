import { objective, standings } from "../../../game/core/campaign.js";
import { type Game, factions } from "../../../game/core/world.js";
import {
  treaty,
  occupied,
  treatyCost,
} from "../../../game/diplomacy/diplomacy.js";

export function ranking(g: Game, seat: number) {
  const { note, target, key } = objective(g);
  const scores = standings(g);
  const highest = Math.max(1, ...scores);
  const unit = {
    ports: "ports",
    empire: "ports",
    trade: "stores delivered",
    navy: "naval victories",
    score: "points",
  }[key];
  return (
    `<p>${note} Eliminate all opponents to win under any rule.</p>` +
    factions
      .map((f, i) => ({ f, i, value: scores[i] }))
      .sort((a, b) => b.value - a.value)
      .map(
        ({ f, i, value }) =>
          `<section class="standingRow" style="--flag:${f.color}">
        <div><strong>${f.name}${i === seat ? " · You" : ""}</strong><b>${value}${target ? " / " + target : " pts"}</b></div>
        <progress value="${value}" max="${Math.max(target, highest)}" aria-label="${f.name} · ${unit}"></progress>
        <p>${f.perk}</p></section>`,
      )
      .join("") +
    '<button class="wide" data-act="diplomacy">Diplomacy</button>'
  );
}

export function diplomacy(g: Game, i: number) {
  const p = g.players[i];
  const rows = factions
    .map((f, j) => {
      if (j === i) return "";
      const pact = treaty(g, i, j);
      const act = (type: string, text: string, disabled = false) =>
        `<button data-act="${type}-${j}" ${disabled || g.paused || p.done ? "disabled" : ""}>${text}</button>`;
      const offer = (trade: boolean) =>
        act(
          trade ? "commercial" : "truce",
          (trade ? "Trade pact" : "Truce") +
            " · " +
            treatyCost(trade) +
            " gold",
          p.gold < treatyCost(trade),
        );
      const siege = g.ports.some(
        (o) =>
          (o.owner === i && o.siege?.attacker === j) ||
          (o.owner === j && o.siege?.attacker === i),
      );
      const relation = pact ? (pact.trade ? "Trade pact" : "Truce") : "At war";
      const status = pact
        ? (pact.pending
            ? (pact.from === i ? "Awaiting reply" : "Offer received") +
              " · " +
              treatyCost(pact.trade) +
              " gold"
            : "Peace") +
          " through turn " +
          (pact.until - 1)
        : "No agreement";
      return `<section class="treaty${pact && !pact.pending ? " ratified" : ""}" style="--flag:${f.color}">
      <small>${pact?.pending ? "Proposed · " : ""}${relation}</small><strong>${f.name}</strong>
   <p>${status}</p>
   ${pact ? `<span class="pactTime">${pact.until - g.turn} turn${pact.until - g.turn === 1 ? "" : "s"} ${pact.pending ? "to reply" : "remaining"}</span>` : ""}
   ${
     pact
       ? pact.pending
         ? (pact.to === i ? act("ratify", "Accept") : "") +
           act("refuse", pact.to === i ? "Decline" : "Withdraw")
         : ""
       : siege
         ? "<p>End your siege before negotiating.</p>"
         : occupied(g, i) || occupied(g, j)
           ? "<p>" +
             (occupied(g, i)
               ? "You already have a pact or proposal."
               : "This faction is in another agreement.") +
             "</p>"
           : offer(false) +
             offer(true) +
             (p.gold < treatyCost(true)
               ? "<p>Need " +
                 (treatyCost(true) - p.gold) +
                 " more gold for a trade pact.</p>"
               : "")
   }
  </section>`;
    })
    .join("");
  return `<div class="commandHead"><small>Turn ${g.turn} · ${p.gold} gold</small><h1>Diplomacy</h1><p>One agreement per faction. Offers expire after three turns.</p></div>
 <div class="terms"><div><strong>Truce · ${treatyCost(false)} gold</strong><p>Six turns without attacks, landings or coastal fire.</p></div>
 <div><strong>Trade pact · ${treatyCost(true)} gold</strong><p>Includes a truce. Each side earns 20 extra gold per loaded delivery while its partner holds a port.</p></div></div>
 <p>The proposer pays on acceptance. Computer captains accept eligible offers immediately. Both parties need an open port for trade.</p>
 <div class="academy treaties">${rows}</div>`;
}
