import { type Game } from "./world.js";
import {
  type Study,
  type Doctrine,
  studies,
  doctrines,
  tier,
  priceOf,
  required,
  output,
} from "./research.js";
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
      const eta = rate
        ? Math.ceil((work - progress) / rate) + " turns"
        : "No open port";
      return `<section><small>${name} · ${level}/2</small><strong>${title}</strong>
    <p>${effect} per level.</p>
    ${
      level === 2
        ? "<b>Complete</b>"
        : a?.field === key
          ? `<progress max="${work}" value="${progress}"></progress><b>${progress} / ${work} · ${eta}</b>`
          : `<button data-act="study-${key}" ${a || locked || price > p.gold || !rate ? "disabled" : ""}>Study · ${price} gold · ${eta}</button>`
    }
  </section>`;
    })
    .join("");
  const completed = Object.keys(r?.levels ?? {}).length;
  const paths = (Object.keys(doctrines) as Doctrine[])
    .map((key) => {
      const [title, effect] = doctrines[key];
      return `<section><strong>${title}</strong><p>${effect}.</p>
   ${r?.doctrine === key ? "<b>Adopted</b>" : r?.doctrine ? "" : `<button data-act="doctrine-${key}" ${locked || !completed ? "disabled" : ""}>Adopt permanently</button>`}</section>`;
    })
    .join("");
  return `<div class="commandHead"><small>Admiralty · ${p.gold} gold</small><h1>Naval research</h1><p>${rate} research / turn · ${a ? studies[a.field][1] : "No active study"}</p></div>
 <div class="commandTools"><span>Study one subject at a time. Open ports keep work going. Up to three naval bases add 2 points each.</span><button data-act="admiralty">Production</button></div>
 <div class="academy">${fields}</div>
 <h3>Naval doctrine</h3><p>After your first study, choose one permanent doctrine for this faction.</p><div class="academy">${paths}</div>`;
}
