import { type Game } from "../../../game/core/world.js";
import {
  type Study,
  type Doctrine,
  studies,
  doctrines,
  tier,
  priceOf,
  required,
  output,
} from "../../../game/fleet/research.js";
import { icon } from "../ui.js";
const marks: Record<Study | Doctrine, string> = {
  engineering: "ports",
  gunnery: "target",
  logistics: "food",
  administration: "log",
  military: "sword",
  navigation: "compass",
  line: "fleet",
  raiders: "sword",
  seapower: "routes",
  expedition: "move",
  confederacy: "crown",
};
export function academy(g: Game, i: number) {
  const p = g.players[i],
    r = p.research,
    a = r?.active,
    rate = output(g, i),
    locked = p.done || g.paused;
  const fields = (Object.keys(studies) as Study[])
    .map((key) => {
      const [name, title, effect] = studies[key],
        level = tier(p, key),
        price = priceOf(p, key),
        work = required(p, key);
      const progress = a?.field === key ? a.work : 0;
      const turns = Math.ceil((work - progress) / rate);
      const eta = rate
        ? turns + (turns === 1 ? " turn" : " turns")
        : "No open port";
      return `<section class="study${a?.field === key ? " studying" : level === 2 ? " mastered" : ""}">
    <div class="studyHeading">${icon(marks[key])}<div><small>${name} · ${level}/2</small><strong>${title}</strong></div></div>
    <p>${effect} per level.</p>
    ${
      level === 2
        ? "<b>Complete</b>"
        : a?.field === key
          ? `<progress max="${work}" value="${progress}" aria-label="${title}"></progress><b>${progress} / ${work} · ${eta}</b>`
          : `<button data-act="study-${key}" ${a || locked || price > p.gold || !rate ? "disabled" : ""}>${price > p.gold ? "Need " + (price - p.gold) + " more gold" : "Study · " + price + " gold"} · ${eta}</button>`
    }
  </section>`;
    })
    .join("");
  const completed = Object.keys(r?.levels ?? {}).length;
  const paths = (Object.keys(doctrines) as Doctrine[])
    .map((key) => {
      const [title, effect] = doctrines[key];
      return `<section class="doctrine${r?.doctrine === key ? " mastered" : ""}"><div class="studyHeading">${icon(marks[key])}<strong>${title}</strong></div><p>${effect}.</p>
   ${r?.doctrine === key ? "<b>Adopted</b>" : r?.doctrine ? "" : `<button data-act="doctrine-${key}" ${locked || !completed ? "disabled" : ""}>Adopt permanently</button>`}</section>`;
    })
    .join("");
  return `<div class="commandHead"><small>Admiralty · ${p.gold} gold</small><h1>Naval research</h1><p>${rate} research / turn · ${a ? studies[a.field][1] : "No active study"}</p></div>
 <div class="commandTools"><span>Study one subject at a time. Open ports keep work going. Up to three naval bases add 2 points each.</span><button data-act="admiralty">Production</button></div>
 <div class="academy">${fields}</div>
 <h3>Naval doctrine</h3><p>${r?.doctrine ? doctrines[r.doctrine][0] + " is your permanent doctrine." : completed ? "Choose one doctrine. This decision lasts for the rest of the campaign." : "Complete one study to unlock a permanent doctrine."}</p><div class="academy doctrines">${paths}</div>`;
}
