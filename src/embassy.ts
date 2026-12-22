import { type Game, factions } from "./world.js";
import { treaty, occupied, treatyCost } from "./diplomacy.js";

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
      return `<section class="treaty"><small>${pact?.pending ? "Proposed · " : ""}${relation}</small><strong>${f.name}</strong>
   <p>${status}</p>
   ${
     pact
       ? pact.pending
         ? (pact.to === i ? act("ratify", "Accept") : "") +
           act("refuse", pact.to === i ? "Decline" : "Withdraw")
         : ""
       : occupied(g, i) || occupied(g, j)
         ? "<p>Diplomatic seat occupied</p>"
         : offer(false) + offer(true)
   }
  </section>`;
    })
    .join("");
  return `<div class="commandHead"><small>Turn ${g.turn} · ${p.gold} gold</small><h1>Diplomacy</h1><p>One agreement per faction. Offers expire after three turns.</p></div>
 <p>Both agreements prevent attacks, sieges and coastal fire for six turns. A trade pact also awards each side 20 extra gold on its own loaded deliveries while the other holds a port.</p>
 <p>The proposer pays the other captain on acceptance. Computer captains accept eligible offers immediately. Finish any siege between the two parties first.</p>
 <div class="academy">${rows}</div>`;
}
