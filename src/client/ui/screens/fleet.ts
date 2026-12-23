import { officers, posting, roster } from "../../../game/fleet/captains.js";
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
  techKeys,
  fitted,
  shipRank,
  fleetRank,
  branches,
  requirement,
  unavailable,
  battleRepair,
  sightRange,
  extraRepairs,
} from "../../../game/fleet/refit.js";
import { miniature, plate, design } from "./harbor.js";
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
  const { row, branch } = requirement(t);
  return `<i class="gear" style="background-position:${(branch * 100) / 3}% ${row * 25}%" aria-hidden="true"></i>`;
};
function manifest(s: Fleet, slot: number) {
  return `<div class="manifest"><h3>Ship register</h3>${s.members.map((h, j) => `<button data-act="member-${j}" aria-pressed="${j === slot}">${miniature(h.kind)}<span>${hullName(h)}${h.captain ? `<small>${officers[h.captain].name}</small>` : ""}${badge(shipRank(h))}${meter((100 * h.hp) / maxHull(h), h.hp / maxHull(h) < 0.35 ? "#eb9566" : "#84c4ab")}</span></button>`).join("")}</div>`;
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
        <div><div><small>${captain.specialty}</small><strong>${captain.name}</strong></div>
        <button data-act="captain-${assigned ? "none" : id}"${disabled || (post && !assigned ? " disabled" : "")}>${action}</button></div>
        <b>${captain.effect}</b>
        <p>${captain.note}</p>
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
      own
        ? `<button data-act="tech-${t}" title="${fittings[t][1]}">${equipment(t)}${fittings[t][0]}</button>`
        : `<span>${fittings[t][0]}</span>`,
    )
    .join("");
  return `<div class="vesselView"><div class="drawing">${plate(h.kind, d.deck)}
 <div class="shipRole">${designInfo.use}</div>
 <div class="commandLink">${h.captain ? officers[h.captain].name + " · " + officers[h.captain].effect : "Unassigned command"}${own ? '<button data-act="page-command">Names &amp; captains →</button>' : ""}</div>
 <div class="outfit"><h3>Installed upgrades</h3>${installed || "Standard fittings"}${own ? '<button data-act="page-tech">View tech tree →</button>' : ""}</div></div>
 <div class="specs">${rows.map(([label, value], j) => (j === 0 ? "<h3>Ship particulars</h3>" : j === 6 ? "<h3>Weaponry & handling</h3>" : "") + `<div>${label}<b>${value}</b></div>`).join("")}</div></div>
 <div class="fleetFoot">${stat("Fleet speed", k.speed + " hex / turn")}${stat("Fleet hull", k.hp + " / " + k.max)}${stat("Stores per hex", k.burn)}${stat("Full range", Math.floor(k.cap / k.burn) + " hex")}${stat("Fleet sight", radius(s) + " hex")}</div>`;
}

function preview(h: Hull, t: Tech, s: Fleet) {
  const { parent, alternative } = requirement(t);
  if ((parent && !fitted(h, parent)) || (alternative && fitted(h, alternative)))
    return "";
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
  ];
  const rows = fields.filter(([, a, b]) => a !== b);
  if (t === "topsails") rows.push(["Fleet speed", speed(before), speed(after)]);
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
function tree(g: Game, i: number, s: Fleet, h: Hull, t: Tech) {
  const dock = openPorts(g, i).find((o) => dist(o.p, s.p) === 1),
    wallet = g.players[i],
    r = requirement(t);
  const node = (key: Tech) => {
    const rule = requirement(key),
      done = fitted(h, key);
    const locked = rule.alternative && fitted(h, rule.alternative);
    const state = done
      ? "installed"
      : locked
        ? "closed"
        : rule.parent && !fitted(h, rule.parent)
          ? "needs"
          : "open";
    return `<button class="techNode ${state}" data-act="tech-${key}" aria-pressed="${key === t}" title="${fittings[key][1]} · ${done ? "Installed" : locked ? "Other path chosen" : rule.tier === 3 ? "Base required" : "Tier " + rule.tier}">${equipment(key)}<span>${fittings[key][0]}</span>${done ? "<b>✓</b>" : locked ? "<b>×</b>" : ""}</button>`;
  };
  const tree = branches
    .map(
      (
        b,
        j,
      ) => `<div class="techBranch ${j === r.branch ? "current" : ""}"><h3>${b}</h3>
 <div class="fork">${node(techKeys[j])}<span class="junction"></span>${node(techKeys[j + 4])}${node(techKeys[j + 8])}${node(techKeys[j + 12])}${node(techKeys[j + 16])}</div></div>`,
    )
    .join("");
  const lock = unavailable(h, t, dock);
  const reason = fitted(h, t)
    ? "Installed"
    : g.paused
      ? "Battle in progress"
      : wallet.done
        ? "Turn ended"
        : s.route || s.escort
          ? "End assignment first"
          : lock ||
            (wallet.gold < r.gold || wallet.wood < r.wood
              ? "Insufficient resources"
              : "");
  const [name, bonus, description] = fittings[t];
  const path = r.alternative
    ? `<div class="pathRule">Requires <b>${fittings[r.parent!][0]}</b> · ${r.tier === 3 ? "Naval base" : "Any port"}<br>${r.tier === 2 ? "Permanently excludes " + fittings[r.alternative][0] + "." : "Final fitting on this path."}</div>`
    : '<div class="pathRule">Available at any friendly port. Choose one permanent specialization in the next tier.</div>';
  return `<div class="techLayout">
 <div class="branchPicker">${branches.map((b, j) => `<button data-act="tech-${techKeys[j]}" aria-pressed="${r.branch === j}">${b}</button>`).join("")}</div>
 <div class="tree"><div class="treeKey"><small>I · Foundation</small><small>II · Choose one</small><small>III · Naval base</small></div>${tree}</div>
 <div class="techDetail"><small>${branches[r.branch]} · Tier ${r.tier}</small>${equipment(t)}<h2>${name}</h2>
 <strong>${bonus}</strong><p>${description}</p>${preview(h, t, s)}${path}
 <div class="purchase">${fitted(h, t) ? badge(shipRank(h)) : cost(r, wallet)}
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
        `<button data-act="member-${j}" aria-pressed="${m === h}"><span>${hullName(m)}</span>${meter((100 * damageRate(m)) / peak, m === h ? "#e1c680" : "#71bca8")}<b>${damageRate(m).toFixed(1)}</b></button>`,
    )
    .join("");
  return `<div class="service">${stat("Hexes sailed", service.sailed)}${stat("Victories", service.wins)}${stat("Combat damage", service.damage)}${stat("Volleys hit", service.hits + " / " + service.shots)}${stat("Accuracy", service.shots ? percent(service.hits, service.shots) + "%" : "—")}${stat("XP", h.xp)}</div>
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
            : overview(h, s, d, own);
  return `<div class="fleetHead"><div><small>${own ? (dock ? dock.name : "At sea") : "Enemy fleet"} · ${s.members.length} / ${LIMIT} ships</small><h1>${s.name} ${fleetBadge(s)}</h1></div>
 <div class="fleetStats">${stat("Power", k.power)}${stat(
   "Broadside",
   s.members.reduce((v, m) => v + volley(m), 0),
 )}${stat("Speed", k.speed + " hex")}${own ? stat("Stores", amount("food", s.food)) : ""}</div></div>${tabs}
 ${tab === "campaigns" ? campaigns(g, s) : tab === "organize" ? '<div class="organize">' + organize + "</div>" : `<div class="inspection">${manifest(s, d.slot)}<div class="record"><div class="shipTitle"><h2>${hullName(h)} ${badge(shipRank(h))}</h2>${tab === "tech" ? cost({ gold: g.players[i].gold, wood: g.players[i].wood }) : tab === "analytics" ? "<small>Service record</small>" : "<small>" + h.xp + " XP · " + (extraRepairs(h) ? "Enhanced dock repair" : "Active service") + "</small>"}</div>${info}</div></div>`}`;
}
