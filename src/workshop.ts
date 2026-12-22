import {
  type Game,
  type Port,
  type Project,
  vessel,
} from "./world.js";
import {
  type Lane,
  projectName,
  productivity,
  waiting,
  refund,
  capacity,
} from "./production.js";
import { level } from "./colony.js";
import { cost } from "./resources.js";

export function projectStatus(g: Game, o: Port, j: Project, rate: number) {
  if (o.siege) return "Suspended";
  return (
    waiting(g, o, j) ||
    (j.progress === j.work
      ? "Ready next turn"
      : j.work-j.progress<=rate?"~1 turn":"~" + Math.ceil((j.work - j.progress) / rate) + " turns")
  );
}
export function workshop(g: Game, o: Port, lane: Lane) {
  const rates = productivity(g, o),
    net = rates.supply,
    rate = rates[lane],
    list = o[lane] ?? [],
    p = g.players[o.owner];
  const locked = !!(p.done || g.paused || o.siege);
  const yard = lane === "yard";
  const tasks = list
    .map((job, idx) => {
      const name = projectName(job);
      const tag = idx ? "Queued" : projectStatus(g, o, job, rate);
      const action = (key: string, text: string, disable = false) =>
        `<button data-act="${key}-${o.p}-${job.id}" ${locked || disable ? "disabled" : ""}>${text}</button>`;
      const dest = job.fleet && vessel(g, job.fleet);
      const assigned = dest
        ? " · " + dest.name.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
        : "";
      const left = refund(job);
      return `<div class="job">
    <div><strong>${name}</strong> <span>${tag}</span>
      <progress value="${job.progress}" max="${job.work}" aria-label="${name}"></progress>
      <div>${job.progress} / ${job.work} work${yard ? " · " + job.crew + " crew at launch" + assigned : ""}</div>
    </div>
    <div>${idx ? action("priority", "Move first") : action("rush", "Overtime", o.overtime === g.turn || job.progress >= job.work || p.gold < 50 || o.stock < 15)}
    ${action("cancelJob", "Cancel" + (left.gold || left.wood ? " + " + cost(left) : ""))}</div>
    </div>`;
    })
    .join("");
  return `<section class="workshop">
   <div class="workTitle"><strong>${yard ? "Shipyard" : "Crew training"} · ${list.length}/${capacity}</strong><b>${rate} work / turn</b></div>
   <details><summary>${net.label} · Supply ${net.score}/100</summary>
   <p>Port ${rates.base} · ${yard ? "Drydock +" + 2 * level(o, "drydock") : "Barracks +" + 3 * level(o, "barracks")} · Supply ${net.bonus >= 0 ? "+" : ""}${net.bonus} · Labor −${rates.labor}% · Mood −${rates.mood}%</p>
   <p>${o.stock} stores on hand. Received ${net.cargo} from ${net.partners} ports over five turns. Only delivered cargo counts.</p>
   </details>
   ${tasks}
   ${list.length ? "<p>Overtime buys extra work for 50 gold and 15 stores once per turn. Cancel to recover unspent materials." + (yard ? " Ships join their assigned fleet if available or launch separately." : " Recruits return to the island on cancellation.") + "</p>" : ""}
 </section>`;
}
