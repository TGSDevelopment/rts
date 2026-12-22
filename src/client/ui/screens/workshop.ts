import {
  type Game,
  type Course,
  type Port,
  type Project,
  vessel,
  ports,
  specs,
} from "../../../game/core/world.js";
import {
  type Lane,
  tuition,
  schools,
  estimate,
  projectName,
  productivity,
  waiting,
  refund,
  capacity,
} from "../../../game/islands/production.js";

import {
  level,
  yields,
  recruitment,
  designs,
  canBuild,
} from "../../../game/islands/colony.js";
import {
  focusOf,
  specialties,
  roleEffects,
  roleDelay,
  type Specialty,
} from "../../../game/islands/strategy.js";
import { budget } from "../../../game/islands/economy.js";
import { meter } from "../widgets/charts.js";
import { amount, cost, supplyColor } from "../widgets/resources.js";

// A snapshot can arrive mid-edit. Keep drafts only while both the port and
// the saved orders are unchanged, even if the ledger has been sorted.
export function rememberSections(root: HTMLElement) {
  const expanded = new Set(
    Array.from(
      root.querySelectorAll<HTMLDetailsElement>("details[open][data-section]"),
      (d) => d.dataset.section,
    ),
  );
  const form = root.querySelector<HTMLDetailsElement>(".ordersForm");
  const focused = document.activeElement;
  return () => {
    for (const d of root.querySelectorAll<HTMLDetailsElement>(
      "details[data-section]",
    ))
      d.open = expanded.has(d.dataset.section);
    const next = root.querySelector<HTMLDetailsElement>(".ordersForm");
    if (
      !form ||
      !next ||
      form.dataset.section !== next.dataset.section ||
      form.dataset.policy !== next.dataset.policy
    )
      return;
    for (const field of form.querySelectorAll<
      HTMLInputElement | HTMLSelectElement
    >("input,select")) {
      const current = next.querySelector<HTMLInputElement | HTMLSelectElement>(
        "#" + field.id,
      );
      if (!current || current.disabled) continue;
      if (
        current instanceof HTMLSelectElement &&
        !Array.from(current.options).some((o) => o.value === field.value)
      )
        continue;
      current.value = field.value;
      if (field === focused) current.focus({ preventScroll: true });
    }
  };
}

export function projectStatus(g: Game, o: Port, j: Project, rate: number) {
  if (o.siege) return "Suspended";
  return (
    waiting(g, o, j) ||
    (j.progress === j.work
      ? "Ready next turn"
      : j.work - j.progress <= rate
        ? "~1 turn"
        : "~" + Math.ceil((j.work - j.progress) / rate) + " turns")
  );
}
function school(g: Game, o: Port, locked: boolean) {
  const p = g.players[o.owner];
  const courses = (Object.keys(schools) as Course[])
    .map((course) => {
      const r = tuition(o, course);
      const need =
        r.tier > level(o, "barracks")
          ? "Needs barracks " + r.tier
          : course === "pressed" && (o.happy ?? 60) < 40
            ? "Needs 40 happiness"
            : (o.pop ?? 0) < r.crew + 10
              ? "Needs " + (r.crew + 10) + " settlers"
              : p.gold < r.gold
                ? "Need " + (r.gold - p.gold) + " more gold"
                : "";
      const benefit = r.strength
        ? "+" + r.strength * r.crew + " landing strength"
        : course === "pressed"
          ? "−15 happiness immediately, even if cancelled"
          : "Up to +60 XP for new ships, scaled by veteran share";
      return `<div class="job course"><div><strong>${r.name}</strong><span>${need || estimate(g, o, "training", r.work)}</span>
      <p>${benefit} · ${r.crew} settlers</p></div>
      <button data-act="enlist-${o.p}-${course}" ${locked || need || p.gold < r.gold ? "disabled" : ""}>Train · ${r.gold} gold</button></div>`;
    })
    .join("");
  return `<details class="courses" data-section="courses-${o.p}"><summary>Special training · Barracks ${level(o, "barracks")}</summary>
    <p>Ships take veterans first. Marines serve only in landings and assaults, before sailors.</p>${courses}</details>
    <p>${p.crew} sailors including ${p.veterans ?? 0} veterans · ${p.landing ?? 0} marine strength</p>`;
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
    <div><strong>${name}</strong> <span class="jobStatus">${tag}</span>
      <progress value="${job.progress}" max="${job.work}" aria-label="${name}"></progress>
      <div>${job.progress} / ${job.work} work${yard ? " · " + job.crew + " crew at launch" + assigned : ""}</div>
    </div>
    <div>${idx ? action("priority", "Move first") : action("rush", "Overtime", o.overtime === g.turn || job.progress >= job.work || p.gold < 50 || o.stock < 15)}
    ${action("cancelJob", "Cancel" + (left.gold || left.wood || left.iron ? " + " + (left.wood ? cost(left) : amount("gold", left.gold)) + (left.iron ? " + " + left.iron + " iron" : "") : ""))}</div>
    </div>`;
    })
    .join("");
  return `<section class="workshop">
   <div class="workTitle"><strong>${yard ? "Shipyard" : "Crew training"} · ${list.length}/${capacity}</strong><b>${rate} work / turn</b></div>
   <details class="supplyDetail" data-section="supply-${lane}-${o.p}"><summary>${net.label} · Supply ${net.score}/100${meter(net.score, supplyColor(net.score))}</summary>
   <p>Port ${rates.base} · ${yard ? "Drydock +" + 2 * level(o, "drydock") : "Barracks +" + 3 * level(o, "barracks")} · Research & doctrine +${rates.advances[lane]} · Pace ×${rates.pace} · Specialization ${focusOf(o)?.[lane] ?? 0} · Supply ${net.bonus >= 0 ? "+" : ""}${net.bonus} · Labor −${rates.labor}% · Mood −${rates.mood}%</p>
   <p>${o.stock} stores on hand. Received ${net.cargo} from ${net.partners} ports over five turns. Only delivered cargo counts.</p>
   </details>
   ${tasks || `<p class="idleWork">${o.siege ? "Work suspended during the siege." : yard ? "Shipyard idle · Order a hull to start construction." : "No recruits in training · " + (o.pop ?? 0) + " settlers in port."}</p>`}
   ${yard ? "" : school(g, o, locked || list.length >= capacity)}
   ${list.length ? "<p>Overtime buys extra work for 50 gold and 15 stores once per turn. Cancel to recover unspent materials." + (yard ? " Ships join their assigned fleet if available or launch separately." : " Recruits return to the island on cancellation.") + "</p>" : ""}
 </section>`;
}

export const commandView = { sort: "supply", descending: false, port: -1 };
export function admiralty(g: Game, i: number) {
  const rows = ports(g, i).map((port) => {
    const rates = productivity(g, port),
      yard = port.yard ?? [],
      training = port.training ?? [];
    const status = (j: Project | undefined, r: number) =>
      j ? projectStatus(g, port, j, r) : "Idle";
    const y = yields(port);
    return {
      port,
      rates,
      yard,
      training,
      status,
      name: port.name,
      supply: rates.supply.score,
      stock: port.stock,
      output: rates.yard,
      crew: training.reduce((a, v) => a + v.crew, 0),
      ships: yard.reduce((a, v) => a + v.kinds!.length, 0),
      gold: port.siege ? 0 : y.gold,
      timber: port.siege ? 0 : y.wood,
    };
  });
  const columns = {
    name: "Port",
    supply: "Supply",
    stock: "Stores",
    output: "Yard / turn",
    ships: "Hulls",
    crew: "Trainees",
    gold: "Gold",
    timber: "Timber",
  };
  const key = commandView.sort as keyof typeof columns;
  rows.sort((a, b) => {
    const x = a[key],
      y = b[key];
    const n =
      typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
    return n * (commandView.descending ? -1 : 1);
  });
  const selected = rows.find((v) => v.port.p === commandView.port) ?? rows[0];
  const sum = (field: "ships" | "crew" | "gold" | "timber") =>
    rows.reduce((n, v) => n + v[field], 0);
  const heading = Object.entries(columns)
    .map(
      ([id, label]) =>
        `<button data-act="sortYards-${id}" aria-pressed="${key === id}">${label}${key === id ? (commandView.descending ? " ↓" : " ↑") : ""}</button>`,
    )
    .join("");
  const collection = rows
    .map((v) => {
      const { port: o, rates: r } = v;
      const color = supplyColor(v.supply);
      return `<button class="yardRow" aria-pressed="${v === selected}" data-act="inspectYard-${o.p}">
      <strong>${o.name}</strong><span class="supplyScore" style="color:${color}">${v.supply}<em> / 100</em>${meter(v.supply, color)}</span>
      <span>${v.stock}<em> stores</em></span><span>${v.output}<em> work</em></span>
      <span>${v.ships}<em> ${v.ships === 1 ? "hull" : "hulls"}</em></span><span>${v.crew}<em> training</em></span>
      <span>+${v.gold}<em> gold</em></span><span>+${v.timber}<em> timber</em></span>
      <small>${
        o.siege
          ? "Under siege · Work suspended"
          : [v.yard[0], v.training[0]]
              .map((j, n) =>
                j
                  ? projectName(j) +
                    " · " +
                    v.status(j, n ? r.training : r.yard)
                  : "",
              )
              .filter(Boolean)
              .join(" &nbsp; / &nbsp; ") || "Both queues idle"
      }</small>
    </button>`;
    })
    .join("");
  const o = selected?.port;
  const r = o && recruitment(o);
  const train =
    o && r && !o.siege
      ? `<button data-act="recruit-${o.p}" ${g.paused || g.players[i].done || (o.training?.length ?? 0) >= capacity || g.players[i].gold < r.gold || (o.pop ?? 0) < r.crew + 10 ? "disabled" : ""}>Train ${r.crew} crew · ${r.gold} gold</button>`
      : "";
  return `<div class="admiralty"><div class="commandHead"><small>Turn ${g.turn} · ${rows.length} ${rows.length === 1 ? "port" : "ports"}</small>
 <h1>The Admiralty</h1><p>${sum("ships")} ${sum("ships") === 1 ? "hull" : "hulls"} ordered &nbsp; · &nbsp; ${sum("crew")} in training &nbsp; · &nbsp; ${g.players[i].crew} crew available</p></div>
 <div class="commandTools"><span class="portIncome">Port income / turn &nbsp; ${amount("gold", "+" + sum("gold"))} ${amount("wood", "+" + sum("timber"))}</span>
 <button data-act="research">Research &amp; doctrine</button><button data-act="supplyMap">Supply map</button></div>
 ${treasury(g, i)}<div class="yardSort">${heading}</div>${collection || "<p>Establish an outpost to start production.</p>"}
 ${
   o
     ? `<div class="commandTools"><strong>${o.name}${o.specialty ? " · " + specialties[o.specialty].name : ""}</strong><button data-act="port-${o.p}">${o.siege ? "Defend" : "Port overview"}</button>
 ${o.siege ? "" : `${train}<button class="gold" data-act="openYard-${o.p}">Order ships</button>`}</div>
 ${o.siege ? "" : governor(o, g.players[i].done || !!g.paused)}<div class="commandQueues">${workshop(g, o, "yard")}${workshop(g, o, "training")}</div>`
     : ""
 }</div>`;
}
export function governor(o: Port, locked: boolean) {
  const policy = o.governor;
  const field = (key: string, label: string, n: number, max: number) =>
    `<label>${label}<input id="auto-${key}" type="number" inputmode="numeric" min="0" max="${max}" value="${n}"></label>`;
  const targets = designs
    .filter((k) => canBuild(o, k))
    .map(
      (k) =>
        `<option value="${k}" ${policy?.kind === k ? "selected" : ""}>${specs[k].name}</option>`,
    )
    .join("");
  const disabled = locked ? "disabled" : "";
  return `<details class="governor ordersForm" data-section="orders-${o.p}" data-policy="${policy ? [policy.kind, policy.quota, policy.reserve, policy.floor].join("-") : "off"}"><summary>Governor · ${policy ? `Maintain ${policy.reserve} spare crew · ${policy.quota} × ${specs[policy.kind].name} · Keep ${policy.floor} gold` : "Production automation off"}</summary>
 <p>Set faction-wide minimums. Zero disables a target. At turn end, this port fills idle queues and counts pending orders everywhere. Training leaves at least 20 settlers.</p>
 <div>${field("reserve", "Spare crew", policy?.reserve ?? 50, 500)}
 <label>Design<select id="auto-kind">${targets}</select></label>
 ${field("quota", "Total ships of this design", policy?.quota ?? 0, 30)}
 ${field("floor", "Keep gold in reserve", policy?.floor ?? 250, 5000)}
 <button class="gold" data-act="appoint-${o.p}" ${disabled}>Save orders</button>
 ${policy ? `<button data-act="dismissGov-${o.p}" ${disabled}>Stop new orders</button>` : ""}</div>
 </details>`;
}
export function roles(g: Game, o: Port) {
  const p = g.players[o.owner],
    delay = roleDelay(g, o);
  return `<details class="governor portRoles" data-section="role-${o.p}"><summary>Island specialization · ${focusOf(o)?.name ?? "Unassigned"}</summary>
 <p>Choose one role for 120 gold and 35 timber. It stays with the island after conquest. ${delay ? "Available again in " + delay + " turns." : "You can change roles after eight turns."}</p>
 <div>${(Object.keys(specialties) as Specialty[]).map((k) => `<button data-act="specialize-${o.p}-${k}" aria-pressed="${o.specialty === k}" ${delay || o.specialty === k || p.done || g.paused || p.gold < 120 || p.wood < 35 ? "disabled" : ""}>${specialties[k].name}<span>${roleEffects(k)}</span></button>`).join("")}</div>
 </details>`;
}
function treasury(g: Game, i: number) {
  const p = g.players[i],
    a = p.accounts;
  if (!a) return "";
  const b = budget(g, i);
  const locked =
    p.done || g.paused || p.gold < 60 || !ports(g, i).some((o) => !o.siege);
  return `<details class="governor treasury" data-section="treasury"><summary>Treasury · ${p.gold} gold (${b.net > 0 ? "+" : ""}${b.net} / turn) · ${a.iron} iron · ${a.powder} powder${a.arrears ? " · " + a.arrears + " owed" : ""}</summary>
 <div class="budgetLines">
 ${[
   ["Income", b.dues],
   ["Crew wages", -b.wages],
   ["Officers", -b.officers],
   ["Upkeep", -b.maintenance],
   ["Net / turn", b.net],
 ]
   .map(
     ([label, n]) =>
       `<span><small>${label}</small><b class="${Number(n) < 0 ? "debit" : ""}">${amount("gold", Number(n) > 0 ? "+" + n : n)}</b></span>`,
   )
   .join("")}
 </div><p>Excludes trade and prizes. Unpaid expenses carry over.</p>
 <p>Open ports supply +${b.iron} iron and +${b.powder} gunpowder each turn. Drydocks and arsenals produce extra iron. Barracks and fortresses produce extra powder.</p>
 <div><button data-act="iron" ${locked ? "disabled" : ""}>Buy 10 iron · 60 gold</button><button data-act="powder" ${locked ? "disabled" : ""}>Buy 10 powder · 60 gold</button></div>
 ${a.history.length ? `<div class="accountBook" tabindex="0" role="region" aria-label="Recent balances"><table><thead><tr><th>Turn</th><th>Cash</th><th>Upkeep</th><th>Iron</th><th>Powder</th><th>Owed</th></tr></thead><tbody>${a.history.map((row) => `<tr><td>${row.turn}</td><td>${row.gold}</td><td>${row.upkeep}</td><td>${row.iron}</td><td>${row.powder}</td><td>${row.arrears}</td></tr>`).join("")}</tbody></table></div>` : ""}
 </details>`;
}
