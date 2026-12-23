import { navyLink } from "./navies.js";
import {
  admirals,
  officers,
  posting,
  roster,
} from "../../../game/fleet/captains.js";
import { stormRisk } from "../../../game/environment/weather.js";

import { radius } from "../../../game/core/sight.js";
import { campaigns } from "./admiralty.js";
import {
  type Game,
  type Fleet,
  type Hull,
  consumption,
  specs,
  sample,
  stats,
  maxHull,
  capacity,
  campaignSpeed,
  power,
  reach,
  volley,
  turnRate,
  reloadTime,
  sailingSpeed,
  openPorts,
  dist,
  emptyService,
  LIMIT,
} from "../../../game/core/world.js";
import {
  type Tech,
  fittings,
  trees,
  blockedBy,
  fitted,
  shipRank,
  fleetRank,
  effect,
  requirement,
  unavailable,
  battleRepair,
  sightRange,
  extraRepairs,
} from "../../../game/fleet/refit.js";
import { miniature, captainHistory, shipHistory } from "../widgets/logbook.js";
import { plate, design } from "./harbor.js";
import { hue, lineChart, meter } from "../widgets/charts.js";
import { cost, amount } from "../widgets/resources.js";

const pages = {
  overview: "Overview",
  command: "Captains",
  tech: "Tech tree",
  analytics: "Analytics",
  organize: "Organize",
  campaigns: "Campaigns",
};
export type FleetPage = keyof typeof pages;
export type Inspector = {
  page: FleetPage;
  slot: number;
  tech: Tech;
  deck: boolean;
};
export const inspect = (page: FleetPage = "overview", slot = 0): Inspector => ({
  page,
  slot,
  tech: "carriages",
  deck: false,
});
export function badge(rank: number, group = false) {
  const label = group ? "Highest ship rank" : "Ship rank";
  return `<span class="insignia${rank > 1 ? " raised" : ""}" title="${label} ${rank}" aria-label="${label} ${rank}"><svg viewBox="0 0 24 26" aria-hidden="true"><path d="M2 2H22V18L12 25 2 18Z" stroke="currentColor" fill="#243737"/><path fill="currentColor" d="M12 3 14 8 19 8 15 11 16 16 12 13 8 16 9 11 5 8 10 8Z"/><path stroke="currentColor" stroke-width="2" fill="none" d="m6 17 6 4 6-4"/></svg>${group ? "Top " : ""}Rank ${rank}</span>`;
}
export const fleetBadge = (s: Fleet) =>
  badge(fleetRank(s), s.members.length > 1);
export const hullName = (h: Hull) =>
  (h.name ?? specs[h.kind].name) + (h.serial ? " №" + h.serial : "");

const stat = (name: string, value: string | number) =>
  `<div><small>${name}</small><strong>${value}</strong></div>`;
const equipment = (t: Tech) => {
  const tile = {
    power: 4,
    hull: 6,
    range: 8,
    stores: 3,
    speed: 1,
    move: 5,
    turn: 9,
    reload: 16,
    sight: 11,
    repair: 18,
    dock: 10,
    tow: 7,
    profit: 15,
    ration: 3,
  }[fittings[t].stat];
  const row = Math.floor(tile / 4),
    branch = tile % 4;
  return `<i class="gear" style="background-position:${(branch * 100) / 3}% ${row * 25}%" aria-hidden="true"></i>`;
};
function manifest(s: Fleet, slot: number) {
  return `<div class="manifest"><h3>Ship register</h3>${s.members.map((h, j) => `<button data-act="member-${j}" aria-pressed="${j === slot}">${miniature(h.kind)}<span>${hullName(h)}${h.captain ? `<small>${officers[h.captain].name}</small>` : ""}${badge(shipRank(h))}${meter((100 * h.hp) / maxHull(h), h.hp / maxHull(h) < 0.35 ? "var(--warning)" : "var(--mint)")}</span></button>`).join("")}</div>`;
}

function registry(g: Game, s: Fleet, h: Hull) {
  const disabled = g.paused || g.players[s.owner].done ? " disabled" : "";
  const field = (
    id: string,
    label: string,
    value: string,
    placeholder: string,
  ) =>
    `<div><label for="${id}">${label}</label><div><input id="${id}" value="${value}" maxlength="30" placeholder="${placeholder}" autocomplete="off"${disabled}><button data-act="${id}"${disabled}>Rename</button></div></div>`;
  return `<div class="registry" data-ship="${s.id}-${h.serial}">
    ${field("renameFleet", "Fleet name", s.name, "Fleet name")}
    ${field("renameShip", specs[h.kind].name + " №" + h.serial, h.name ?? "", specs[h.kind].name)}
    </div>
    ${navyLink(g, s) || '<div class="commandLink"><span>One captain qualifies this fleet for a navy group.</span><button data-act="navies">Navy groups →</button></div>'}
    <div class="commission"><h3>Royal Navy · ${roster.filter((id) => !posting(g, s.owner, id)).length} available</h3><span>Storm risk here · ${stormRisk(g, s.p, h)}% per active turn</span></div>
    <div class="officers">${roster
      .map((id) => {
        const captain = officers[id],
          post = posting(g, s.owner, id),
          assigned = post?.h === h;
        const action = assigned
          ? "Relieve"
          : post
            ? "Posted"
            : h.captain
              ? "Replace"
              : "Assign";
        return `<section class="${assigned ? "posted" : ""}">
        <div><div><small>${captain.specialty}</small><strong>${captain.name} ${captainHistory(id)}</strong></div>
        <button data-act="captain-${assigned ? "none" : id}"${disabled || (post && !assigned ? " disabled" : "")}>${action}</button></div>
        <b>${captain.effect}</b>
        ${post ? `<small>${assigned ? "In command" : post.s.name + " · " + hullName(post.h)}</small>` : ""}
      </section>`;
      })
      .join("")}</div>
    <p class="hint">Each captain commands one ship in your navy. Relieve an officer before transferring them. Speed changes apply in full next turn. Bonuses are game rules inspired by historical service.</p>`;
}
function overview(h: Hull, s: Fleet, d: Inspector, own: boolean) {
  const base = specs[h.kind],
    designInfo = design[h.kind],
    k = stats(s),
    loaded = !!s.food;
  const rows: (string | number)[][] = [
    ["Hull", h.hp + " / " + maxHull(h)],
    ["Crew", base.crew],
    ["Campaign speed", campaignSpeed(h) + " hex / turn"],
    ["Stores capacity", capacity(h)],
    ["Consumption", consumption(h) + " / hex"],
    ["Sight", sightRange(h) + " hex"],
    ["Gun ports", designInfo.guns + " per side"],
    ["Power", power(h)],
    ["Broadside", volley(h) + " damage"],
    ["Stern rake", volley(h, 2) + " damage"],
    ["Gun range", reach(h) + " units"],
    ["Reload", reloadTime(h) + " s"],
    [
      "Battle speed",
      +(sailingSpeed(h) * (loaded ? 1 : 0.6)).toFixed(1) + " units / s",
    ],
    ["Turn rate", Math.round((turnRate(h) * 180) / Math.PI) + "° / s"],
    ["Battle repair", "+" + battleRepair(h) + " HP"],
    ["XP", h.xp],
  ];
  const installed = h.tech
    ?.map((t) =>
      own && requirement(h.kind, t)
        ? `<button data-act="tech-${t}" title="${fittings[t].label}">${equipment(t)}${fittings[t].name}</button>`
        : `<span>${fittings[t].name}</span>`,
    )
    .join("");
  return `<div class="vesselView"><div class="drawing">${plate(h.kind, d.deck, s.owner)}
 <div class="shipRole">${designInfo.use}</div>
 <div class="commandLink">${h.captain ? `<span>${officers[h.captain].name} ${captainHistory(h.captain)} · ${officers[h.captain].effect}</span>` : "Unassigned command"}${own ? '<button data-act="page-command">Names &amp; captains →</button>' : ""}</div>
 <div class="outfit"><h3>Installed upgrades</h3>${installed || "Standard fittings"}${own ? '<button data-act="page-tech">View tech tree →</button>' : ""}</div></div>
 <div class="specs">${rows.map(([label, value], j) => (j === 0 ? "<h3>Ship particulars</h3>" : j === 6 ? "<h3>Weaponry & handling</h3>" : "") + `<div>${label}<b>${value}</b></div>`).join("")}</div></div>
 <div class="fleetFoot">${stat("Fleet speed", k.speed + " hex / turn")}${stat("Fleet hull", k.hp + " / " + k.max)}${stat("Stores per hex", k.burn)}${stat("Full range", Math.floor(k.cap / k.burn) + " hex")}${stat("Fleet sight", radius(s) + " hex")}</div>`;
}

function preview(h: Hull, t: Tech, s: Fleet) {
  if (blockedBy(h, t)) return "";
  const before = { ...h, tech: h.tech?.filter((v) => v !== t) },
    after = { ...h, tech: [...(before.tech ?? []), t] };
  const speed = (member: Hull) =>
    stats({ members: s.members.map((v) => (v === h ? member : v)) }).speed;
  const fields: (string | number)[][] = [
    ["Power", power(before), power(after)],
    ["Broadside", volley(before), volley(after)],
    ["Gun range", reach(before), reach(after)],
    ["Reload (s)", reloadTime(before), reloadTime(after)],
    ["Battle speed", sailingSpeed(before), sailingSpeed(after)],
    ["Hex / turn", campaignSpeed(before), campaignSpeed(after)],
    [
      "Turn (°/s)",
      Math.round((turnRate(before) * 180) / Math.PI),
      Math.round((turnRate(after) * 180) / Math.PI),
    ],
    ["Max hull", maxHull(before), maxHull(after)],
    ["Dock bonus", extraRepairs(before), extraRepairs(after)],
    ["Repair", battleRepair(before), battleRepair(after)],
    ["Capacity", capacity(before), capacity(after)],
    ["Sight", sightRange(before), sightRange(after)],
    ["Stores / hex", consumption(before), consumption(after)],
    ["Tow bonus", effect(before, "tow"), effect(after, "tow")],
    ["Trade bonus", effect(before, "profit"), effect(after, "profit")],
  ];
  const rows = fields.filter(([, a, b]) => a !== b);
  if (fittings[t].stat === "move")
    rows.push(["Fleet speed", speed(before), speed(after)]);
  return (
    '<div class="refitDelta">' +
    rows
      .map(
        ([name, a, b]) => `<div>${name}<span>${a} → <b>${b}</b></span></div>`,
      )
      .join("") +
    "</div>"
  );
}
function node(h: Hull, key: Tech, selected: Tech) {
  const rule = requirement(h.kind, key)!,
    done = fitted(h, key),
    lock = blockedBy(h, key);
  const needs = (rule.parent && !fitted(h, rule.parent)) || h.xp < rule.xp;
  const state = done ? "installed" : lock ? "closed" : needs ? "needs" : "open";
  const f = fittings[key];
  return `<button class="techNode ${state}" data-act="tech-${key}" aria-pressed="${key === selected}" title="${f.label} · ${rule.xp} XP">${equipment(key)}<span>${f.name}</span>${done ? "<b>✓</b>" : lock ? "<b>×</b>" : ""}</button>`;
}

function pathRule(h: Hull, t: Tech) {
  const r = requirement(h.kind, t)!,
    lock = blockedBy(h, t);
  const notes = [r.tier >= 3 ? "Naval base" : "Friendly port"];
  if (r.parent) notes.push("Requires " + fittings[r.parent].name);
  if (lock) notes.push("Closed by " + fittings[lock].name);
  else if (r.alternative) {
    const choice = { ...h, tech: [...(h.tech ?? []), t] };
    const lost = trees[h.kind]
      .filter((f) => f.from && blockedBy(choice, f.keys[0]) === t)
      .map((f) => f.name);
    notes.push(
      "Permanently closes " +
        [fittings[r.alternative].name, ...lost].join(" and "),
    );
  }
  const next = trees[h.kind].find((b) => b.from === t);
  if (next) notes.push("Opens " + next.name);
  return `<div class="pathRule">${notes.join("<br>")}</div>`;
}
function purchaseBlock(g: Game, s: Fleet, h: Hull, t: Tech) {
  const wallet = g.players[s.owner],
    r = requirement(h.kind, t)!;
  if (fitted(h, t)) return "Installed";
  if (g.paused || wallet.done) return "Waiting for orders";
  if (s.route || s.escort || s.shuttle) return "End assignment first";
  const dock = openPorts(g, s.owner).find((o) => dist(o.p, s.p) === 1);
  return (
    unavailable(h, t, dock) ||
    (wallet.gold < r.gold || wallet.wood < r.wood
      ? "Insufficient resources"
      : "")
  );
}
function tree(g: Game, i: number, s: Fleet, h: Hull, selected: Tech) {
  const branches = trees[h.kind];
  const t = requirement(h.kind, selected) ? selected : branches[0].keys[0];
  const r = requirement(h.kind, t)!;
  const detail = fittings[t],
    reason = purchaseBlock(g, s, h, t);
  const rows = branches
    .map((b) => {
      const [root, ...paths] = b.keys;
      return `<div class="techBranch ${b === r.fork ? "current" : ""}"><h3>${b.name} ${b.from ? " · From " + fittings[b.from].name + " · IV–VI" : ""}</h3>
   <div class="fork">${node(h, root, t)}<span class="junction"></span>${paths.map((key) => node(h, key, t)).join("")}</div></div>`;
    })
    .join("");
  return `<div class="treeSummary"><b>${specs[h.kind].name} · ${branches.length * 5} fittings</b> · ${h.xp} XP · Choose one path per fork. XP stays with the crew. <button data-act="automation" ${g.paused || g.players[i].done ? "disabled" : ""}>${s.training ? "Training · On" : "Fleet exercises"}</button></div>
 <div class="techLayout">
 <div class="branchPicker">${branches.map((b) => `<button data-act="branch-${b.keys[0]}" aria-pressed="${r.fork === b}">${b.name}</button>`).join("")}</div>
 <div class="tree"><div class="treeKey"><small>Foundation</small><small>Choose one</small><small>Naval base</small></div>${rows}</div>
 <div class="techDetail"><small>${r.fork.name} · Tier ${r.tier} · ${r.xp} XP</small>${equipment(t)}<h2>${detail.name}</h2>
 <strong>${detail.label}</strong><p>${detail.description}</p>${preview(h, t, s)}${pathRule(h, t)}
 <div class="purchase">${fitted(h, t) ? badge(shipRank(h)) : cost(r, g.players[i])}
 <button class="gold" data-act="refit-${t}" ${reason ? "disabled" : ""}>${reason || "Install · Rank " + (shipRank(h) + 1)}</button></div></div></div>`;
}

function analytics(s: Fleet, h: Hull, g: Game) {
  const turn = g.turn;
  const service = h.service ?? emptyService(),
    k = stats(s),
    history = [...(s.history ?? []), sample(s, turn)],
    turns = history.map((r) => r.turn);
  const series = (
    name: string,
    color: string,
    data: (r: ReturnType<typeof sample>) => number,
  ) => ({ name, color, values: history.map(data) });
  const percent = (v: number, max: number) => Math.round((100 * v) / max);
  const damageRate = (m: Hull) => volley(m) / reloadTime(m);
  const peak = Math.max(...s.members.map(damageRate));
  const bars = s.members
    .map(
      (m, j) =>
        `<button data-act="member-${j}" aria-pressed="${m === h}"><span>${hullName(m)}</span>${meter((100 * damageRate(m)) / peak, m === h ? "var(--brass)" : "var(--mint)")}<b>${damageRate(m).toFixed(1)}</b></button>`,
    )
    .join("");
  return `<div class="service">${stat("Hexes sailed", service.sailed)}${stat("Victories", service.wins)}${stat("Combat damage", service.damage)}${stat("Volleys hit", service.hits + " / " + service.shots)}${stat("Accuracy", service.shots ? percent(service.hits, service.shots) + "%" : "—")}${stat("XP", h.xp)}</div>
 <div class="serviceLog"><h3>Crew log · ${service.drills ?? 0} turns training</h3>
 ${service.discoveries?.map((d) => `<p>Turn ${d.turn} · <b>First ashore</b> at ${d.island}</p>`).join("") ?? ""}
 ${service.battles?.map((b) => `<p>Turn ${b.turn} · <b>${b.fate}</b> against ${b.opponent}${b.captain ? " · " + officers[b.captain].name : ""}${b.admiral ? " · Adm. " + admirals[b.admiral].name : ""}${b.hp ? " · " + b.hp + " HP left" : ""}${b.damage ? " · " + b.damage + " damage dealt" : ""}</p>`).join("") || "Awaiting first engagement"}</div>
 <div class="analyticsBody"><div><h3>Broadside damage per second</h3>${bars}<p>Maximum sustained damage against a target in the firing arc, before raking bonuses.</p></div>
 <div><h3>Fleet endurance</h3>${meter(percent(s.food, k.cap), hue.food)}<p>${amount("food", s.food + " / " + k.cap)} · ${k.burn} stores per hex</p>
 <h2>${Math.floor(s.food / k.burn)} hexes remaining</h2><p>${Math.floor(s.food / k.burn / k.speed)} full turns at ${k.speed} moves per turn. ${s.members.length > 1 ? "Formation costs " + (Math.min(...s.members.map(campaignSpeed)) - k.speed) + " moves per turn." : ""}</p></div></div>
 ${
   history.length === 1
     ? `<div class="snapshot"><h3>Current fleet · Turn ${turn}</h3>
 <table class="data"><thead><tr><th>Ship</th><th>Hull</th><th>Power</th><th>Speed</th><th>Stores / hex</th></tr></thead><tbody>${s.members.map((m) => `<tr><th>${hullName(m)}</th><td>${m.hp} / ${maxHull(m)}</td><td>${power(m)}</td><td>${campaignSpeed(m)}</td><td>${consumption(m)}</td></tr>`).join("")}</tbody></table></div>`
     : `<div class="charts">${lineChart("Fleet readiness · %", turns, [series("Hull", "#72c9b5", (v) => percent(v.hp, v.max)), series("Stores", "#ecbe6b", (v) => percent(v.food, v.cap))], 100)}
 ${lineChart("Fleet power", turns, [series("Power", "#ecbe6b", (v) => v.power)])}</div>`
 }
 <div class="weatherStats"><h3>Weather exposure · ${s.name}</h3>
 <table class="data"><thead><tr><th>Ship</th><th>Captain</th><th>Storm risk</th><th>Turns in storms</th><th>HP lost</th></tr></thead>
 <tbody>${s.members.map((m) => `<tr><th>${hullName(m)}</th><td>${m.captain ? officers[m.captain].name : "—"}</td><td>${stormRisk(g, s.p, m)}%</td><td>${m.service?.stormTurns ?? 0}</td><td>${m.service?.stormLoss ?? 0}</td></tr>`).join("")}</tbody></table></div>
 <p class="hint">Risk applies only in an active storm at this location. Service totals follow each ship. ${history.length === 1 ? "End the turn to start tracking fleet readiness and power." : "Charts show up to 29 turn endings and the current fleet, including changes to its roster."}</p>`;
}
export function dossier(
  g: Game,
  i: number,
  s: Fleet,
  d: Inspector,
  organize: string,
  icon: (key: string) => string,
) {
  const own = i === s.owner,
    k = stats(s),
    h = s.members[d.slot] ?? s.members[0],
    dock = openPorts(g, i).find((o) => dist(o.p, s.p) === 1);
  const tab = own ? d.page : "overview";
  const tabs = own
    ? `<nav class="tabs" role="tablist">${Object.entries(pages)
        .map(
          ([key, label], j) =>
            `<button role="tab" aria-selected="${tab === key}" class="${tab === key ? "active" : ""}" data-act="page-${key}">${icon(["fleet", "crown", "improve", "bars", "ports", "compass"][j])}${label}</button>`,
        )
        .join("")}</nav>`
    : "";
  const info =
    tab === "organize"
      ? ""
      : tab === "command"
        ? registry(g, s, h)
        : tab === "tech"
          ? tree(g, i, s, h, d.tech)
          : tab === "analytics"
            ? analytics(s, h, g)
            : navyLink(g, s) + overview(h, s, d, own);
  return `<div class="fleetHead"><div><small>${own ? (dock ? dock.name : "At sea") : "Enemy fleet"} · ${s.members.length} / ${LIMIT} ships</small><h1>${s.name} ${fleetBadge(s)}</h1></div>
 <div class="fleetStats">${stat("Power", k.power)}${stat(
   "Broadside",
   s.members.reduce((v, m) => v + volley(m), 0),
 )}${stat("Speed", k.speed + " hex")}${own ? stat("Stores", amount("food", s.food)) : ""}</div></div>${tabs}
 ${tab === "campaigns" ? campaigns(g, s) : tab === "organize" ? '<div class="organize">' + organize + "</div>" : `<div class="inspection">${manifest(s, d.slot)}<div class="record"><div class="shipTitle"><h2>${hullName(h)} ${badge(shipRank(h))} ${tab === "overview" ? "" : shipHistory(h.kind, s.owner)}</h2>${tab === "tech" ? cost({ gold: g.players[i].gold, wood: g.players[i].wood }) : tab === "analytics" ? "<small>Service record</small>" : "<small>" + h.xp + " XP · " + (extraRepairs(h) ? "Enhanced dock repair" : "Active service") + "</small>"}</div>${info}</div></div>`}`;
}
