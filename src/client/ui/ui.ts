import { shipHistory } from "./widgets/logbook.js";
import { shoreIndex } from "../render/shores.js";
import { report, bounty } from "../../game/environment/explorers.js";
import { warning } from "../../game/environment/weather.js";
import { officers } from "../../game/fleet/captains.js";
import { fortifications, scene } from "./screens/admiralty.js";
import {
  charters,
  battery,
  site,
  progress as objective,
} from "../../game/islands/strategy.js";
import {
  dossier,
  badge,
  fleetBadge,
  hullName,
  type Inspector,
} from "./screens/fleet.js";
import { shipRank } from "../../game/fleet/refit.js";
import { channel } from "../../game/combat/waters.js";
import { peaceful } from "../../game/diplomacy/diplomacy.js";
import { bombardment } from "../../game/fleet/research.js";
import { budget, ironFor, powderFor } from "../../game/islands/economy.js";
import { workshop, roles } from "./screens/workshop.js";
import {
  capitalLimit,
  capacity as queueLimit,
  estimate,
  hullWork,
  landingForce,
} from "../../game/islands/production.js";
import { harbor, type Draft, newDraft } from "./screens/harbor.js";
import { amount, cost, type Resource } from "./widgets/resources.js";
import {
  type Game,
  type Fleet,
  type Arena,
  stats,
  maxHull,
  warship,
  has,
  LIMIT,
  type Port,
  type Kind,
  hull,
  specs,
  factions,
  ports,
  land,
  openPorts,
  besieging,
  relief,
  vessel,
  fleet,
  dist,
  defended,
  guard,
} from "../../game/core/world.js";
import {
  captureCrew,
  siegeGoal,
  siegeStores,
  assaultCost,
  rallyCost,
  rank,
  rankNames,
  portSight,
  outpostGoal,
  baseGoal,
  investment,
  designs,
  canBuild,
  buildCost,
  effect,
  efficiency,
  happiness,
  housing,
  income,
  labor,
  level,
  maxLevel,
  morale,
  recruitment,
  repairCost,
  dockRepair,
  workCost,
  workOrder,
  works,
  yields,
} from "../../game/islands/colony.js";
import { hue, lineChart, drivers, tile, meter } from "./widgets/charts.js";

export const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const shapes: Record<string, string> = {
  fit: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="3"/>',
  map: '<path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17"/>',
  settings:
    '<path d="M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  music:
    '<path d="M9 17V5l12-3v12M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="18" cy="15" rx="3" ry="2.6"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  storm:
    '<path d="M7 14H6a4 4 0 010-8 6 6 0 0111 1 3.5 3.5 0 010 7h-1M13 10l-4 6h5l-4 6"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  fleet: '<path d="M12 2v15m-2-13L4 14h6zm4 1v9h7zM2 17h20l-4 4H6z"/>',
  ports:
    '<circle cx="12" cy="5" r="3"/><path d="M12 8v13m-5-11h10M2 14q10 14 20 0m-20 4v-4h4m12 0h4v4"/>',
  routes:
    '<circle cx="5" cy="18" r="3"/><circle cx="19" cy="5" r="3"/><path d="M8 18h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h5m-3-3 3 3-3 3"/>',
  log: '<path d="M4 3h16v18H4a2 2 0 0 1 0-4h16M6 3v14m4-9h6m-6 4h4"/>',
  multi:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20q0-7 7-7t7 7zm14-15q6 3 0 6m1 3q5 0 5 6h-3"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3h.1"/>',
  bars: '<path d="M3 20h18M5 16v-4h2v4M11 16V7h2v9m4 0V3h2v13"/>',
  improve: '<path d="m4 13 8-8 8 8M4 20l8-8 8 8"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  target:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  hp: '<path d="m12 2 9 4v5q-1 7-9 11-8-4-9-11V6z"/><path d="m8 12 3 3 5-6"/>',
  food: '<path d="M3 4h18v16H3zm1 1 16 14M20 5 4 19"/>',
  move: '<path d="m20 3-5 18-4-8-9-3z"/>',
  sword:
    '<path d="m3 21 5-5m-4-2 6 6m-3-4L19 3l2 1-1 4L9 18M3 3l4 1 4 4m5 5 2 3m-4 4 6-6m-4 2 5 5M3 3l1 4 4 4"/>',
  next: '<path d="m6 5 7 7-7 7m8-14 7 7-7 7"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  mouse: '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m17 7-3 7-7 3 3-7z"/>',
  crown: '<path d="M4 16 2 5l6 5 4-7 4 7 6-5-2 11zM5 20h14"/>',
};
export function icon(id: string) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    shapes[id] +
    "</svg>"
  );
}
export const rose =
  '<svg class="rose" viewBox="-22 -22 44 44" fill="none" stroke="currentColor"><circle r="17"/><circle r="14" opacity=".5"/>' +
  Array.from(
    { length: 8 },
    (_, j) =>
      '<g transform="rotate(' +
      j * 45 +
      ") scale(" +
      (j % 2 ? 0.67 : 1) +
      ')"><path d="M0-22 4-4 0 0-4-4Z"/><path d="M0-22 4-4 0 0Z" fill="currentColor"/></g>',
  ).join("") +
  '<circle r="2" fill="#192225"/></svg>';
export const button = (
  act: string,
  label: string,
  cl = "",
  title = "",
  disabled = false,
) =>
  '<button data-act="' +
  act +
  '" class="' +
  cl +
  '" ' +
  (title ? 'title="' + title + '" aria-label="' + title + '"' : "") +
  (disabled ? " disabled" : "") +
  ">" +
  label +
  "</button>";
export const rowItem = (left: string, right: string) =>
  '<div class="row"><div>' + left + "</div>" + right + "</div>";
export const hint = (s: string) => '<p class="hint">' + s + "</p>";
function resourcesBar(g: Game, i: number) {
  const p = g.players[i],
    inc = income(g, i);
  return [p.gold, p.wood, ports(g, i).reduce((n, o) => n + o.stock, 0), p.crew]
    .map((v, j) => {
      const label = ["Gold", "Timber", "Stores", "Crew"][j],
        gain = [
          p.accounts ? budget(g, i).net : inc.gold,
          inc.wood,
          inc.food,
          0,
        ][j];
      return (
        '<div class="resource" title="' +
        label +
        '"><small>' +
        label +
        "</small><div>" +
        amount(
          (["gold", "wood", "food", "crew"] as Resource[])[j],
          v.toLocaleString("en-US"),
        ) +
        (gain
          ? "<em> " + (gain > 0 ? "+" : "−") + Math.abs(gain) + "</em>"
          : "") +
        "</div></div>"
      );
    })
    .join("");
}
export function header(
  g: Game,
  i: number,
  name: string,
  code: string,
  ledger: boolean,
) {
  const p = g.players[i];
  return (
    '<header><button data-act="factions" title="' +
    esc(name) +
    '" class="identity">' +
    '<i class="binnacle" aria-hidden="true"></i>' +
    "<span><b>Blackwake</b><small>" +
    factions[i].name +
    '</small></span></button><div class="riches">' +
    resourcesBar(g, i) +
    "</div><nav>" +
    button(
      "multi",
      icon("multi") + "<span>" + (code || "Multiplayer") + "</span>",
      "multiplayer",
      "Multiplayer",
    ) +
    button("help", icon("help"), "plain", "How to play") +
    button("menu", icon("menu"), "plain", "Game menu") +
    "</nav><aside>" +
    ["fleet", "ports", "routes", "log"]
      .map((k, j) =>
        button(
          k,
          '<i aria-hidden="true"></i><span>' +
            ["Fleets", "Ports", "Trade", "Log"][j] +
            "</span>",
          k === "log" && p.dispatch && !p.dispatch.funded
            ? "tool dispatchAlert"
            : "tool",
          ["Fleets", "Ports", "Trade routes", "Captain’s log"][j],
        ),
      )
      .join("") +
    button(
      "ledger",
      icon("log") + "<span>Ledger</span>",
      ledger ? "tool chosen" : "tool",
      "Quartermaster’s ledger (L)",
    ) +
    '</aside><div class="turn"><span>Turn ' +
    g.turn +
    "</span>" +
    button(
      "end",
      (g.players[i].done ? "Waiting…" : "End Turn") + icon("next"),
      "gold",
      "End turn",
      g.players[i].done || !!g.duel || !!g.paused,
    ) +
    "</div></header>"
  );
}
function portrait(k: Kind) {
  const n =
    k === "brig"
      ? 0
      : k === "frigate" || k === "line"
        ? 1
        : k === "scout"
          ? 2
          : 3;
  return (
    '<span class="hullIcon" style="background-position:' +
    (n % 2 ? "right" : "left") +
    " " +
    (n >= 2 ? "bottom" : "top") +
    '"></span>'
  );
}
const datum = (name: string, value: string | number) =>
  "<div><small>" + name + "</small>" + value + "</div>";
export function shipCard(g: Game, i: number, s: Fleet) {
  const k = stats(s),
    own = s.owner === i,
    camp = own && besieging(g, s),
    dock = openPorts(g, i).find((o) => dist(o.p, s.p) === 1);
  const actions: string[] = [];
  if (own && warning(g, s))
    actions.push(button("ledger", warning(g, s), "stormAlert"));
  if (own && s.voyage)
    actions.push(
      button(
        "page-campaigns",
        charters[s.voyage.kind].title +
          " · " +
          s.voyage.count +
          "/" +
          charters[s.voyage.kind].goal,
        "",
        objective(g, s),
      ),
    );
  if (
    own &&
    !g.players[i].done &&
    !g.paused &&
    !s.route &&
    !s.escort &&
    (!camp || s.restock || s.explore)
  )
    actions.push(
      button(
        "automation",
        s.training
          ? "Training · On"
          : "Automation" + (s.shuttle || s.explore || s.restock ? " · On" : ""),
        s.training || s.shuttle || s.explore || s.restock ? "chosen" : "",
      ),
    );
  if (camp)
    actions.push(
      button(
        "island-" + camp.p,
        "Siege · " + camp.siege!.progress + "/" + camp.siege!.goal,
        "gold",
      ),
    );
  else if (own && !s.shuttle && !g.players[i].done && !g.paused) {
    if (s.route || s.escort)
      actions.push(button("cancel", "Stop " + (s.route ? "route" : "escort")));
    if (dock && k.hp < k.max)
      actions.push(
        button(
          "repair-" + dock.p,
          "Repair " + cost(repairCost(dock), g.players[i]),
        ),
      );
    if (dock && s.food < k.cap)
      actions.push(button("refuel-" + dock.p, "Resupply"));
    if (has(s, "trade") && !s.route && !s.escort && !s.training)
      actions.push(button("route", "Set trade route"));
    if (has(s, "supply"))
      for (const v of fleet(g, i))
        if (dist(s.p, v.p) === 1 && v.food < stats(v).cap)
          actions.push(button("transfer-" + v.id, "Supply " + v.name));
    if (!s.route && !s.escort && !s.training && warship(s)) {
      for (const v of fleet(g, i))
        if (v.route && guard(g, v) === v && dist(s.p, v.p) === 1)
          actions.push(button("escort-" + v.id, "Escort " + v.name));
      for (const o of g.ports)
        if (
          o.owner !== i &&
          !peaceful(g, i, o.owner) &&
          !o.seen &&
          dist(s.p, o.p) <= (o.owner < 0 ? 1 : 2)
        )
          actions.push(
            button(
              "island-" + o.p,
              o.owner < 0
                ? "Establish outpost"
                : o.siege
                  ? "View siege"
                  : "Attack port",
              "gold",
            ),
          );
    }
  }
  return (
    '<section class="ship">' +
    button("clear", icon("close"), "dismiss", "Deselect") +
    "<small>" +
    (own
      ? dock
        ? "Moored · " + dock.name
        : "At sea"
      : factions[s.owner].name) +
    " &nbsp; / &nbsp; " +
    s.members.length +
    (s.members.length === 1 ? " ship" : " ships") +
    "</small><h2>" +
    s.name +
    fleetBadge(s) +
    '</h2><div class="summary">' +
    datum("Power", k.power) +
    datum("Hull", k.hp + " / " + k.max) +
    datum("Stores", own ? amount("food", s.food + " / " + k.cap) : "—") +
    datum("Moves", own ? s.mp + " / " + k.speed : "—") +
    '</div><div class="roster">' +
    s.members
      .map((h, j) =>
        button(
          "member-" + j,
          portrait(h.kind),
          "member",
          hullName(h) +
            (h.captain ? " · " + officers[h.captain].name : "") +
            " · Rank " +
            shipRank(h) +
            " · " +
            h.hp +
            " HP",
        ),
      )
      .join("") +
    button("manage", "Overview", "inspect") +
    (own
      ? button("page-tech", icon("improve"), "shortcut", "Tech tree") +
        button("page-analytics", icon("bars"), "shortcut", "Analytics")
      : "") +
    "</div>" +
    (actions.length
      ? '<div class="actions">' + actions.join("") + "</div>"
      : "") +
    "</section>"
  );
}
export function manage(g: Game, i: number, s: Fleet, d: Inspector) {
  return dossier(
    g,
    i,
    s,
    d,
    d.page === "organize" && s.owner === i ? organize(g, i, s) : "",
    icon,
  );
}
function organize(g: Game, i: number, s: Fleet) {
  const dock = openPorts(g, i).find((o) => dist(o.p, s.p) === 1);
  const edit =
    s.owner === i &&
    dock &&
    !s.route &&
    !s.escort &&
    !g.players[i].done &&
    !g.paused;
  let out = "";
  if (!edit)
    out += hint(
      s.owner !== i
        ? "Enemy fleet"
        : !dock
          ? "Sail beside a friendly port to change this fleet."
          : g.players[i].done
            ? "Wait for the next turn."
            : "End the current assignment before editing.",
    );
  if (s.voyage) out += hint("Finish or abandon this campaign to detach ships.");
  out += s.members
    .map((h, j) =>
      rowItem(
        hullName(h) +
          badge(shipRank(h)) +
          shipHistory(h.kind, s.owner) +
          "<small>" +
          h.hp +
          " / " +
          maxHull(h) +
          " hull · " +
          h.xp +
          " XP</small>",
        edit && !s.voyage && s.members.length > 1
          ? button("detach-" + j, "Detach")
          : portrait(h.kind),
      ),
    )
    .join("");
  if (edit && dock && s.members.length < LIMIT) {
    const options = fleet(g, i).filter(
      (v) =>
        s !== v &&
        dist(v.p, dock.p) === 1 &&
        !v.route &&
        !v.escort &&
        !v.voyage &&
        v.members.length + s.members.length <= LIMIT,
    );
    if (options.length)
      out +=
        "<h3>Merge at " +
        dock.name +
        "</h3>" +
        options
          .map((v) =>
            rowItem(
              v.name + " · " + v.members.length,
              button("merge-" + v.id, "Merge"),
            ),
          )
          .join("");
    out += workshop(g, dock, "yard") + "<h3>Commission into fleet</h3>";
    for (const kind of designs) {
      if (!canBuild(dock, kind)) continue;
      const v = specs[kind];
      out += rowItem(
        v.name +
          shipHistory(kind, i) +
          "<small>" +
          amount("crew", v.crew) +
          " · +" +
          v.power +
          " power · " +
          stats({ members: [...s.members, hull(kind)] }).speed +
          " moves after · " +
          estimate(g, dock, "yard", hullWork[kind]) +
          (g.players[i].accounts
            ? " · " + ironFor(g.players[i], [kind]) + " iron"
            : "") +
          "</small>",
        capitalLimit(g, i, [kind])
          ? "Already committed"
          : button(
              "commission-" + kind,
              cost(buildCost(i, [kind]), g.players[i]),
            ),
      );
    }
  }
  return out;
}
export function battleHud(g: Game, b: Arena, side: number) {
  const groups = g.duel!.ids.map(
    (id, n) =>
      "<div>" +
      g.ships.find((v) => v.id === id)!.name +
      '<small id="count' +
      n +
      '" data-hull="' +
      stats(g.ships.find((v) => v.id === id)!).hp +
      '"></small></div>',
  );
  const action = (id: string, label: string, help = label) =>
    `<button id="${id}" data-act="${id}" title="${help}">${label}</button>`;
  const ground = b.banks?.[0];
  const sea = ground ? channel[ground.kind] : ["Open sea", "Clear water"];
  const conditions = sea[0] + (b.fog ? " · Fog" : "");
  const cards = b.units
    .map((u, n) =>
      u.side === side
        ? '<button id="unit' +
          n +
          '" data-act="unit-' +
          n +
          '">' +
          portrait(u.kind) +
          "<span>" +
          (u.name ?? specs[u.kind].name) +
          " · R" +
          shipRank(u) +
          "<em></em><small></small><i></i></span></button>"
        : "",
    )
    .join("");
  return (
    '<div class="battleHead">' +
    groups[0] +
    `<strong class="windClock"><span id="timer"></span><small>Wind <b style="transform:rotate(${b.wind ?? Math.PI / 2}rad)">➜</b></small></strong>` +
    groups[1] +
    `</div><div class="seaState" title="${sea[1]}"><b>${conditions}</b><span>${sea[1]}</span></div>
    <div class="battleView">${button("findFlag", icon("fleet"), "", "Find flagship (F)")}${button("battleFit", icon("fit"), "", "Fit battlefield (O)")}${button("battleZoom-1", "+", "", "Zoom in")}${button("battleZoom-0", "−", "", "Zoom out")}</div>
    <div class="battleBar">` +
    (side < 0
      ? "Spectating"
      : '<div class="boats">' +
        cards +
        '</div><div class="orders"><div>' +
        action(
          "guard",
          "Guard",
          "Follow the flagship and intercept threats (G)",
        ) +
        action("engage", "Engage", "Pursue enemies and engage at will (E)") +
        action(
          "flagship",
          "Take flag",
          "Make this ship your flagship. The old flagship becomes its escort.",
        ) +
        action("stop", "Stop", "Take manual control and stop sailing (S)") +
        "</div><div>" +
        action("line", "Line") +
        action("column", "Column") +
        action("wedge", "Wedge") +
        action("preserve", "Keep spacing") +
        "</div><div>" +
        action("hold", "Hold fire") +
        action("boost", "Full sail") +
        action("heal", "Repair") +
        action("chain", "Chain shot") +
        "</div></div>") +
    '</div><div class="battleHint"><b id="batteries"></b><span id="battleGuide"></span></div>'
  );
}
export function surveyNotice(g: Game) {
  const d = g.discovery;
  if (!d) return "";
  const o = land(g, d.p)!;
  return `<div class="surveyNotice" role="status">
 <button data-act="locate-${o.p}"><small>Explorers’ report · Locate on chart</small><b>${o.name} · ${site(o).name}</b><span>First outpost earns ${bounty(g)}</span></button>
 ${button("foldReport", icon("close"), "dismiss", "Keep report in ledger")}</div>`;
}
const islandPic = (o: Port, cl = "islandPic") =>
  shoreIndex(o) >= 0
    ? `<div class="${cl} wildShore" style="background-position:${["left top", "right top", "left bottom", "right bottom"][shoreIndex(o)]}"></div>`
    : '<div class="' +
      cl +
      '" style="background-position:' +
      (o.level === 2
        ? "left top"
        : o.level === 1
          ? "right bottom"
          : o.art === 1
            ? "right top"
            : "left bottom") +
      '"></div>';
export type PortTab =
  "overview" | "improve" | "shipyard" | "ledger" | "defense";
const portTabs: [PortTab, string][] = [
  ["overview", "Overview"],
  ["improve", "Improvements"],
  ["shipyard", "Harbor"],
  ["ledger", "Analytics"],
  ["defense", "Defenses"],
];
const signed = (n: number) => (n < 0 ? "−" + Math.abs(n) : "+" + n);
const pct = (n: number) => Math.round(n * 100) + "%";
function progress(o: Port) {
  const n = investment(o);
  return [
    "",
    "Unlock brigantines · " + n + " / " + outpostGoal + " improvements",
    "Upgrade to a naval base for frigates",
    "Unlock ship of the line · " + n + " / " + baseGoal + " improvement levels",
    "All hull designs unlocked · " + n + " improvement levels",
  ][rank(o)];
}
function portScreen(g: Game, i: number, o: Port, tab: PortTab, draft: Draft) {
  const y = yields(o),
    e = efficiency(o),
    pop = o.pop ?? 0,
    room = housing(o),
    happy = o.happy ?? 0,
    spirit = o.morale ?? 0;
  const r = rank(o);
  let str =
    `<div class="portHead">${islandPic(o, "portPic")}<div class="portInfo"><small>${rankNames[r]} · Level ${r} <span class="stars">${"◆".repeat(r)}${"◇".repeat(4 - r)}</span></small><h1>${o.name}</h1><div class="advance">${progress(o)} &nbsp;·&nbsp; Sight ${portSight(o)} hex</div></div><div class="wallet"><small>Fleet reserves</small>${cost(g.players[i])}</div></div><nav class="tabs" role="tablist">` +
    portTabs
      .map(
        ([k, label], n) =>
          `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? "active" : ""}" data-act="tab-${k}">${icon(["ports", "improve", "fleet", "bars", "hp"][n])}${label}</button>`,
      )
      .join("") +
    "</nav>";
  if (tab === "overview" || tab === "ledger")
    str +=
      '<div class="tiles">' +
      tile(
        "Population",
        pop + " / " + room,
        pct(pop / room) + " of housing",
        pop / room > 0.85,
      ) +
      tile(
        "Happiness",
        String(happy),
        "toward " + happiness(g, o).target,
        happy < 40,
      ) +
      tile(
        "Morale",
        String(spirit),
        "toward " + morale(g, o).target,
        spirit < 30,
      ) +
      tile("Efficiency", pct(e.total), "of full output", e.total < 0.8) +
      tile(
        "Stores",
        amount("food", o.stock),
        signed(y.food - y.upkeep) + " a turn",
        o.stock < y.upkeep * 3,
      ) +
      "</div>";
  if (tab === "defense") str += fortifications(g, o);
  if (tab === "overview")
    str += hint(site(o).name + " · " + site(o).effect) + overview(g, i, o);
  if (tab === "improve") str += roles(g, o) + improvements(g, i, o);
  if (tab === "shipyard") str += harbor(g, i, o, draft);
  if (tab === "ledger") str += analytics(g, o);
  return str;
}
function overview(g: Game, i: number, o: Port) {
  const y = yields(o),
    e = efficiency(o),
    pop = o.pop ?? 0,
    enemies = g.ships.some(
      (s) => s.owner !== i && !peaceful(g, i, s.owner) && dist(s.p, o.p) <= 3,
    );
  const alerts: string[] = [];
  if (pop / housing(o) > 0.85)
    alerts.push("Overcrowded. Build cottages to house more settlers.");
  if (o.stock === 0)
    alerts.push("Storehouses are empty. Settlers are leaving.");
  else if (o.stock < y.upkeep * 3) alerts.push("Stores are running low.");
  if (e.workforce < 1)
    alerts.push(
      "Short of hands: " + pop + " of " + labor(o) + " workers needed.",
    );
  if (enemies) alerts.push("Enemy sails within three hexes.");
  if ((o.morale ?? 50) < 30)
    alerts.push("Unrest is cutting production by 15%.");
  if (o.taken !== undefined && g.turn - o.taken < 8)
    alerts.push("Recently conquered. The townsfolk are wary.");
  const r = recruitment(o),
    fix = repairCost(o),
    docked = fleet(g, i).filter((v) => dist(v.p, o.p) === 1);
  let str =
    '<div class="yields">' +
    [
      ["Gold", y.gold, "", hue.gold],
      ["Timber", y.wood, "", hue.wood],
      [
        "Stores",
        y.food - y.upkeep,
        y.food + " grown · " + y.upkeep + " eaten",
        hue.food,
      ],
    ]
      .map(
        ([label, v, note, color]) =>
          '<div><i style="background:' +
          color +
          '"></i><small>' +
          label +
          " per turn</small><strong>" +
          amount(
            label === "Gold" ? "gold" : label === "Timber" ? "wood" : "food",
            signed(v as number),
          ) +
          "</strong><span>" +
          (note || "after " + pct(e.total) + " efficiency") +
          "</span></div>",
      )
      .join("") +
    "</div>";
  str +=
    "<h3>Reports</h3>" +
    (alerts.length
      ? alerts
          .map((a) => '<p class="alert">' + icon("help") + a + "</p>")
          .join("")
      : hint("All quiet. The settlers are fed, housed and at work."));
  str += "<h3>Docked fleets</h3>";
  str += rowItem(
    "Dockside repairs<small>Docked ships regain " +
      dockRepair(o) +
      " hull each per turn</small>",
    '<span class="figure">' + cost(fix) + " to fully repair</span>",
  );
  for (const v of docked)
    str += rowItem(
      v.name +
        "<small>" +
        v.members.length +
        (v.members.length === 1 ? " ship" : " ships") +
        " · " +
        stats(v).hp +
        " / " +
        stats(v).max +
        " hull</small>",
      button("edit-" + v.id, "Edit fleet"),
    );
  if (!docked.length)
    str += hint(
      "No fleets alongside. Bring ships beside the island to repair and refit.",
    );
  str += workshop(g, o, "training") + "<h3>Orders</h3>";
  const short = pop < r.crew + 10;
  str += rowItem(
    "Train " +
      amount("crew", r.crew) +
      "<small>" +
      (short
        ? "Needs " + (r.crew + 10) + " settlers"
        : estimate(g, o, "training", 20) +
          " · Uses settlers and briefly lowers happiness") +
      "</small>",
    button(
      "recruit-" + o.p,
      amount("gold", r.gold, g.players[i].gold < r.gold),
      "",
      "",
      short ||
        (o.training?.length ?? 0) >= queueLimit ||
        g.players[i].done ||
        !!g.paused ||
        g.players[i].gold < r.gold,
    ),
  );
  if (o.level === 1)
    str += rowItem(
      "Upgrade to base<small>Doubles base production and unlocks frigates and higher improvement levels</small>",
      button(
        "upgrade-" + o.p,
        cost({ gold: 200, wood: 65 }, g.players[i]),
        "",
        "",
        g.players[i].done ||
          !!g.paused ||
          g.players[i].gold < 200 ||
          g.players[i].wood < 65,
      ),
    );
  return str;
}
function improvements(g: Game, i: number, o: Port) {
  const p = g.players[i];
  return (
    hint(
      o.level === 2
        ? "Each improvement can reach level 3. Costs rise with every level."
        : "Outposts can build one level of each improvement. Upgrade to a base for improvement levels 2 and 3.",
    ) +
    '<div class="works">' +
    workOrder
      .map((k, j) => {
        const n = level(o, k),
          top = n >= 3,
          capped = n >= maxLevel(o),
          c = workCost(o, k),
          poor = p.gold < c.gold || p.wood < c.wood;
        const pips = [1, 2, 3]
          .map(
            (j) =>
              '<b class="' +
              (j <= n ? "on" : j > maxLevel(o) ? "locked" : "") +
              '"></b>',
          )
          .join("");
        return (
          `<div class="work"><div class="workHead">${k === "barracks" ? '<i class="barracksIcon">' + icon("sword") + "</i>" : `<i style="background-position:${((j % 4) * 100) / 3}% ${j < 4 ? 0 : 100}%"></i>`}<div><strong>${works[k].name}</strong><span class="pips" aria-label="Level ${n} of 3">` +
          pips +
          "</span></div></div><p>" +
          works[k].about +
          "</p>" +
          "<dl><dt>Now</dt><dd>" +
          effect(k, n, amount) +
          "</dd>" +
          (top
            ? ""
            : "<dt>Next</dt><dd>" + effect(k, n + 1, amount) + "</dd>") +
          "</dl>" +
          button(
            "improve-" + o.p + "-" + k,
            top ? "Fully built" : capped ? "Base needed" : cost(c, p),
            "wide",
            capped
              ? ""
              : (poor ? "Insufficient resources for " : "Improve ") +
                  works[k].name +
                  " · " +
                  c.gold +
                  " gold, " +
                  c.wood +
                  " timber",
            capped || poor || p.done || !!g.paused,
          ) +
          "</div>"
        );
      })
      .join("") +
    "</div>"
  );
}
function analytics(g: Game, o: Port) {
  const h = o.history ?? [],
    turns = h.map((c) => c.turn),
    y = yields(o),
    e = efficiency(o),
    mood = happiness(g, o),
    spirit = morale(g, o);
  const charts =
    turns.length < 2
      ? lineChart("Turn history", turns, [])
      : '<div class="charts">' +
        lineChart("Population and housing", turns, [
          { name: "Settlers", color: "#c9c3b0", values: h.map((c) => c.pop) },
          {
            name: "Housing",
            color: "#7f9399",
            values: h.map((c) => c.housing ?? housing(o)),
            reference: true,
          },
        ]) +
        lineChart(
          "Happiness and morale",
          turns,
          [
            {
              name: "Happiness",
              color: hue.happy,
              values: h.map((c) => c.happy),
            },
            {
              name: "Morale",
              color: hue.morale,
              values: h.map((c) => c.morale),
            },
          ],
          100,
        ) +
        lineChart("Production per turn", turns, [
          { name: "Gold", color: hue.gold, values: h.map((c) => c.gold) },
          { name: "Timber", color: hue.wood, values: h.map((c) => c.wood) },
          { name: "Stores", color: hue.food, values: h.map((c) => c.food) },
        ]) +
        lineChart("Storehouse", turns, [
          { name: "Stores", color: hue.food, values: h.map((c) => c.stock) },
        ]) +
        "</div>";
  const why =
    '<div class="why">' +
    drivers("What drives happiness", mood.factors, o.happy ?? 0, mood.target) +
    drivers(
      "What drives morale",
      spirit.factors,
      o.morale ?? 0,
      spirit.target,
    ) +
    "</div>";
  const rows = (["gold", "wood", "food"] as const)
    .map((k) => {
      const parts = y.parts[k].filter(([, v]) => v),
        base = parts.reduce((n, [, v]) => n + v, 0);
      return (
        "<tr><th>" +
        { gold: "Gold", wood: "Timber", food: "Stores" }[k] +
        "</th><td>" +
        (parts.map(([label, v]) => label + " " + v).join(" · ") || "None") +
        "</td><td>" +
        base +
        "</td><td>" +
        y[k] +
        "</td></tr>"
      );
    })
    .join("");
  const production =
    "<h3>Production breakdown</h3>" +
    '<div class="portTable" tabindex="0" role="region" aria-label="Production breakdown"><table class="data"><thead><tr><th>Resource</th><th>Sources</th><th>Base</th><th>After efficiency</th></tr></thead><tbody>' +
    rows +
    "<tr><th>Upkeep</th><td>Settlers eat one store per 20 people</td><td>−" +
    y.upkeep +
    "</td><td>−" +
    y.upkeep +
    "</td></tr></tbody></table></div>" +
    '<div class="efficiency">' +
    [
      ["Workforce", e.workforce, (o.pop ?? 0) + " of " + labor(o) + " hands"],
      ["Mood", e.mood, "65% + half of happiness"],
      [
        "Garrison",
        e.unrest,
        e.unrest < 1 ? "Unrest below 30 morale" : "Orderly",
      ],
    ]
      .map(
        ([label, v, note]) =>
          "<div><small>" +
          label +
          "</small><strong>×" +
          (v as number).toFixed(2) +
          "</strong>" +
          meter(((v as number) * 100) / 1.15, "#c9c3b0") +
          "<span>" +
          note +
          "</span></div>",
      )
      .join("") +
    "</div>" +
    hint("Efficiency " + pct(e.total) + " = workforce × mood × garrison.");
  const table =
    '<details><summary>Turn-by-turn ledger</summary><div class="portTable" tabindex="0" role="region" aria-label="Port ledger">' +
    '<table class="data"><thead><tr><th>Turn</th><th>Settlers</th><th>Happy</th><th>Morale</th><th>Gold</th><th>Timber</th><th>Stores</th><th>Eaten</th><th>In store</th><th>Hull mended</th></tr></thead><tbody>' +
    [...h]
      .reverse()
      .map(
        (c) =>
          "<tr>" +
          [
            c.turn,
            c.pop,
            c.happy,
            c.morale,
            c.gold,
            c.wood,
            c.food,
            c.upkeep,
            c.stock,
            c.repaired,
          ]
            .map((v) => "<td>" + v + "</td>")
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div></details>";
  return charts + why + production + table;
}
function siegePanel(g: Game, i: number, o: Port, support?: Fleet) {
  const siege = o.siege!,
    fleet = vessel(g, siege.fleet)!,
    defending = o.owner === i,
    locked = g.players[i].done || !!g.paused,
    left = siege.goal - siege.progress,
    ration = siegeStores(o),
    relieved = relief(g, o);
  const phase = !siege.progress
    ? "Landing party ashore"
    : left === 1
      ? "At the gates"
      : "Digging siege trenches";
  let html = `<section class="siege">
    <div class="cover">${scene(4)}<small>Land siege · ${o.level === 2 ? "Naval base" : "Outpost"}</small><h2>${phase}</h2>
    <span>${factions[siege.attacker].name} against ${factions[o.owner].name}</span></div>
    <div class="siegeCount"><b>${siege.progress} / ${siege.goal} advances</b><span>${siege.assault ? "Storming the walls" : left === 1 ? "Final turn" : left + " turns left"}</span></div>
    <div class="siegeSteps" aria-hidden="true">${Array.from(
      { length: siege.goal },
      (_, j) =>
        `<i class="${j < siege.progress ? "taken" : j < siege.progress + (siege.assault ? 2 : 1) ? "next" : ""}"></i>`,
    ).join("")}</div>
    <p>Trade, repairs and dock supplies are suspended. Whoever holds the port takes its stores and withheld income.</p>
    <div class="siegeCount"><span>Held in port</span><b>${cost({ gold: siege.gold, wood: siege.wood })} ${defending ? amount("food", o.stock) : "+ local stores"}</b></div>`;
  if (relieved)
    html += hint(
      "Relief fleet alongside. The siege breaks at turn end unless it leaves or is defeated.",
    );
  if (defending) {
    html += hint(
      "Sink " +
        fleet.name +
        " or end the turn with a scout or warship alongside this island to lift the siege.",
    );
    html += siege.rallied
      ? hint("The barricade added one advance.")
      : hint("Raise a barricade once to delay capture by one advance.") +
        button(
          "rally-" + o.p,
          "Raise barricade " + amount("food", rallyCost),
          "gold wide",
          "",
          locked || o.stock < rallyCost,
        );
  } else {
    html += hint(
      fleet.name +
        " holds " +
        amount("food", fleet.food) +
        ". The camp uses " +
        ration +
        " stores each turn. Keep the coast clear.",
    );
    if (fleet.food < ration)
      html +=
        '<p class="siegeWarning">Send a supply ship before turn end or lose the siege.</p>';
    if (siege.assault)
      html += hint("Reinforcements will make two advances this turn.");
    else if (left >= 2) {
      html += hint(
        "Gain one advance each turn. After the first, spend landing strength for a second advance this turn.",
      );
      html += button(
        "assault-" + o.p,
        "Storm the walls · " +
          assaultCost +
          " of " +
          landingForce(g.players[i]) +
          " strength",
        "gold wide",
        "",
        locked || !siege.progress || landingForce(g.players[i]) < assaultCost,
      );
    }
    const guns = battery(o, g.turn);
    if (guns.silent)
      html += hint("Battery silenced through turn " + o.silenced + ".");
    else if (
      support &&
      support.id !== fleet.id &&
      support.owner === i &&
      support.mp &&
      warship(support) &&
      !support.escort &&
      !support.route &&
      !defended(g, o) &&
      dist(support.p, o.p) <= 2
    ) {
      const k = stats(support);
      html += hint(
        "Battery " +
          guns.strength +
          "/" +
          guns.max +
          ". " +
          support.name +
          " can fire for " +
          k.power +
          " damage using all remaining moves.",
      );
      html += button(
        "bombard-" + o.p,
        "Bombard coast " + amount("food", k.burn),
        "wide",
        "",
        locked || support.food < k.burn,
      );
    } else
      html += hint(
        "Coastal guns deal " +
          guns.damage +
          " hull damage each turn. Another warship can bombard from two hexes.",
      );
    html += button(
      "withdraw-" + o.p,
      "Withdraw · landing party lost",
      "wide",
      "",
      locked,
    );
  }
  return html + "</section>";
}
export function islandPanel(
  g: Game,
  i: number,
  o: Port,
  s?: Fleet,
  tab: PortTab = "overview",
  draft: Draft = newDraft(o),
) {
  const own = o.owner === i,
    empty = o.owner < 0;
  if (o.siege) return siegePanel(g, i, o, s);
  if (own) return portScreen(g, i, o, tab, draft);
  let str =
    islandPic(o) +
    "<center>" +
    (empty
      ? "Unclaimed island"
      : factions[o.owner].name +
        " · " +
        rankNames[rank(o)] +
        " · Level " +
        rank(o) +
        (level(o, "fort") ? " · Fort level " + level(o, "fort") : "")) +
    "</center>" +
    hint(
      g.discovery?.p === o.p
        ? report(g)
        : site(o).name + " · " + site(o).effect,
    );
  if (peaceful(g, i, o.owner))
    return (
      str +
      hint("Protected by treaty.") +
      button("diplomacy", "Diplomacy", "wide")
    );
  {
    str += hint(
      empty
        ? "Establish an outpost for " +
            cost({ gold: 120, wood: 35, crew: 10 }, g.players[i])
        : "Land " +
            captureCrew(o) +
            " of " +
            landingForce(g.players[i]) +
            " landing strength after clearing the defending ships. Hold a fleet here for " +
            siegeGoal(o) +
            " advances at " +
            siegeStores(o) +
            " stores per turn. Capture the port, local stores and withheld gold and timber. A relief warship can break the siege.",
    );
    const ready =
      s &&
      s.owner === i &&
      s.mp > 0 &&
      !s.escort &&
      !s.route &&
      !besieging(g, s) &&
      warship(s) &&
      !g.players[i].done &&
      !g.paused;
    const b = battery(o, g.turn),
      guarded = !empty && defended(g, o);
    if (!empty)
      str += hint(
        b.silent
          ? "Guns silenced through turn " + o.silenced
          : "Battery " +
              b.strength +
              " / " +
              b.max +
              " · " +
              b.damage +
              " hull damage on landing or at turn end within " +
              b.range +
              " hex · Repairs " +
              b.recovery +
              " per turn.",
      );
    if (guarded) return str + hint("Enemy defenders nearby.");
    if (ready && dist(s.p, o.p) <= 2 && !empty && !b.silent) {
      const k = stats(s);
      str += hint(
        "Bombard for " +
          (k.power + bombardment(g.players[i])) +
          " battery damage. Costs all remaining moves and " +
          amount("food", k.burn) +
          ". Deplete the battery to silence it through next turn.",
      );
      str +=
        s.food >= k.burn
          ? button(
              "bombard-" + o.p,
              "Bombard coast" +
                (g.players[i].accounts ? " · " + powderFor(s) + " powder" : ""),
              "wide",
            )
          : hint("Insufficient supplies to bombard.");
    }
    if (ready && dist(s.p, o.p) === 1) {
      if (!empty && !b.silent && stats(s).hp - s.members.length < b.damage)
        str += hint("Too damaged to storm the shore.");
      else if (!empty && s.food < siegeStores(o))
        str += hint("Load more stores before landing.");
      else if (!empty && landingForce(g.players[i]) < captureCrew(o))
        str += hint("Train more sailors or marines before landing.");
      else
        str += button(
          "claim-" + o.p,
          empty ? "Establish outpost" : "Begin land siege",
          "gold wide",
        );
    } else
      str += hint(
        "To claim, select a free scout or warship alongside the coast with movement left.",
      );
  }
  return str;
}
export const help = `
<h3>Captain’s chart</h3>
<p>M toggles chart and sea. L opens the quartermaster’s ledger. Select an entry to jump to it. O fits all your holdings. N cycles fleets with moves left. Use the dotted hexes to give orders in either view.</p>
<p>Hatching marks uncharted water. Faded islands show your last report. Enemy fleets disappear outside current sight. Scouts see five hexes, bases four, and other fleets and outposts three. A sighting anywhere in your network lets you plan through that water. Use multiple short legs to explore.</p>
<h3>Claim the archipelago</h3>
<p>Open Faction standings for your campaign goal, or outlast every rival. Drag the sea to pan. Scroll or pinch to zoom. Use the minimap to jump, or the toolbar to find fleets, ports, routes and the log.</p>
<h3>Map controls</h3>
<p>Open the folded map at the edge of the screen. Choose Chart (F1) or Sea (F2), or press M to switch between them. Press F4 to toggle trade lanes, escorts and supply assignments alongside any overlay. Press the same overlay key again to clear it. Use the four corners (O) to fit your holdings, or the target to center your selection.</p>
<p><b>F3 Supply</b> shows your ports’ supply scores. <b>F5 Pacts</b> shows rival fleets and ports, negotiations and turns left on agreements. Pending offers grant no protection.</p>
<p><b>F6 Output</b> shows gold, timber and stores after upkeep per turn at your ports. <b>F7 Power</b> shows fleet power and battery strength (B). The bars show remaining hull or battery strength.</p>
<p><b>F8 Storms</b> plots the remaining course of each moving storm and marks your fleets’ risk per ship now or next turn. Select Find storm to visit each forecast.</p>
<h3>Sail & settle</h3>
<p>Select a ship and click a dotted hex. Try Windrunner near Palm Key. Move alongside an island with a scout or warship, save one movement and click the island. Recruit and build by selecting a friendly port. A base doubles income and unlocks warships.</p>
<h3>The Admiralty</h3>
<p>Open Ports → The Admiralty or press P. Sort your ports by output or supplies, review jobs, and dispatch orders while ships are at sea. A governor keeps your chosen reserve and ship targets across all ports while respecting the gold you set aside.</p>
<p>Actual deliveries in the last five turns improve supply. The supply map shows each port’s score. Send loaded ships from different ports to speed up construction and training. A siege suspends work.</p>
<h3>Research and doctrine</h3>
<p>Study one field at a time. A working port keeps research going and naval bases increase its pace. Your first completed study unlocks a permanent doctrine. Compare the bonuses before committing.</p>
<h3>Advanced economy</h3>
<p>Under advanced rules, check Treasury in the Admiralty. New ships consume iron. Attacks require powder. Crew, officers and ship maintenance cost gold every turn. Buy emergency shipments before committing your fleet.</p>
<h3>Diplomacy and dispatches</h3>
<p>Open Diplomacy in the game menu for truces and trade pacts. A gold dot on the log signals a dispatch. Check the requirements and deadline before spending gold on a project.</p>
<h3>Island economy</h3>
<p>Each port has settlers, happiness and morale. Settlers work the port, eat its stores and supply recruits. Happiness and a steady garrison raise efficiency. Overcrowding, empty storehouses, press gangs and conquest lower it. Open a port's Improvements tab to build markets, plantations, sawmills, drydocks, barracks, taverns, forts, cottages and lighthouses. Each lighthouse level extends port sight by one hex. Each building can reach improvement level 1 at an outpost or 3 at a base. The Analytics tab charts every turn and shows what drives each number. Docked ships mend each turn, faster with a drydock.</p>
<h3>Harbor</h3><p>Two improvements unlock brigantines at an outpost. A naval base unlocks frigates immediately. Four improvement levels at a base unlock ships of the line. Inspect a design’s profile or deck plan, then queue a single ship or stage up to five to launch together. Train crew from Overview while ships are built. Drydocks speed construction and barracks speed training. Regular deliveries help both. A finished ship waits for crew and a berth. One fleet takes one berth. Closing the port discards any unbuilt drafts.</p>
<h3>Coastal defenses</h3><p>Outposts begin with light guns. Open Defenses to strengthen batteries, block landings and extend sight. A base supports a third tier. Clear nearby defenders, then bombard from up to two hexes to prevent return fire, or storm the port at a cost in hull.</p>
<h3>Land sieges</h3><p>Land troops from an adjacent scout or warship. Each point of landing strength uses one marine strength first, then one sailor if needed. The fleet stays offshore and feeds the camp. Outposts need two advances and bases three, plus one per fort level. End turns to advance, or commit extra crew after the first turn to storm the walls. Trade and dock services stop. Run out of stores or lose the supporting fleet and the landing fails.</p>
<p>Defenders can use port stores to raise a barricade once. Finish a turn with a friendly warship or scout alongside the island to break the siege. The victor gets all stored supplies, gold and timber. Occupation cuts every route to that port.</p>
<h3>Explorers and whales</h3><p>Look in the ledger for public surveys. A red star marks the island. Found the first outpost by the reported turn to win the find. The land stays on your chart even if the prize expires. In calm seas, finish on or beside a whale pod to net up to 8 stores from the fish it follows. Pods move each turn.</p>
<h3>Storms</h3><p>Dashed boundaries mark a storm brewing for next turn. Solid boundaries show an active storm. Some stay put. Others move two hexes between active turns. Amber dashed hexes show where the storm will spread next turn. Open the ledger to locate each forecast. Entering or leaving a storm hex costs two moves, or your last move. Each ship ending the turn inside risks 6–14 hull damage, down to 1 HP. The chance falls from 40% to 10% beside any outpost or base.</p>
<h3>Names and captains</h3><p>Choose Overview → Captains. Rename the fleet or the selected ship. Each player can post each historical Royal Navy officer to one ship. Orders follow that hull when it changes fleets. Relieve an officer to make them available again.</p>
<h3>Fleet campaigns</h3><p>Open Overview and choose Campaigns at port. Complete an objective and return to a friendly harbor to claim resources or ship experience. Each fleet can earn each honor once. Review recent battle reports in the captain’s log.</p>
<h3>Fleets</h3><p>Use Overview to inspect each hull, Analytics to compare performance and Organize to commission, merge or detach ships beside a friendly port. Up to five sail together at the slowest ship’s speed minus one per additional ship, down to one move. All consume stores. Detaching splits supplies by hold capacity.</p>
<h3>Tech tree</h3><p>Each design has its own fittings. Use Automation → Train fleet for 2 XP per idle turn up to 40. Winning earns 20 or 40 XP. Installing never spends XP. Dock at a friendly port and end assignments before installing. Every fork is permanent. Tiers III–VI require a naval base. Ships of the line are limited to one per navy. Each fitting raises the ship’s rank by one. The fleet displays its highest rank. New speed applies to campaign movement next turn. Resupply to fill expanded holds.</p><h3>Supply lines</h3>
<p>Each hex costs supplies. Scouts use 1, merchants and supply ships 2, brigs 3, frigates 5 and ships of the line 8. Adjacent ports refill holds each turn. Move a supply ship beside a depleted vessel and choose Supply. It keeps 10 in reserve.</p>
<h3>Automation</h3><p>Open Automation on a free fleet. Exploration spends remaining moves at turn end, keeping a route home and pausing near enemies. Set a stores threshold to dispatch a supply ship to a stocked friendly harbor. It can be intercepted and tracks the fleet as it moves. A lone supply ship can serve another fleet.</p>
<h3>Protect trade</h3>
<p>At a port, select a merchant and set a route to another port. It shuttles supplies and earns gold each leg. Select a neighboring warship to escort it. An escort takes attacks first and can slow the convoy.</p>
<h3>Battle</h3>
<p>With movement and provisions, click an enemy within reach. Withdraw before fighting to concede and save the fleet. Defeated survivors and rescued ships return two turns later at an open friendly berth. Keep a port and sail with support. Adjacent fleets each tow one disabled vessel, or two with a supply ship. Without a port, losses are permanent. Either captain can choose manual combat.</p>
<p>Your first ship flies the flag. The others guard it and intercept nearby threats. G assigns guards and E lets captains hunt independently. Sail, pursue or stop to take back control. Select a ship and choose Take flag to change leaders. If the flagship falls, guards engage independently. F finds the flagship and O shows the whole battle.</p>
<p>Drag a box or Shift-click ships to select. Click or tap water to sail or an enemy to pursue. Shift-click water to queue waypoints. Choose a formation before moving. Right-drag from a destination to set the final heading. Ships fire automatically through their side arcs. Cross an enemy’s stern for maximum damage. A selects all, S stops, Ctrl + 1–9 saves groups. Scroll or pinch to zoom. Middle-drag or use two fingers to pan. Mist cuts range by 35%, shoals slow heavy ships and tidal arrows show the fastest heading. Watch the wind arrow and keep friendly ships out of the line of fire. Each side reloads independently. Toggle Chain shot to damage sails at the cost of hull damage. Repair restores sails too. Highest percentage of starting hull wins after 150 seconds. Ties favor the defender. Each 20 XP adds 1 power, up to 12.</p>
<h3>Fog Salvo</h3><p>Hide your fleet among the reefs. Fire on enemy squares or spend a shot on a flare to count unhit ship sections in a 3 × 3 area. Hit every section to sink a ship. The smaller fleet fires first and gets three flares instead of two. Three or more ships afloat give a third shot each round. Survivors keep their damage.</p>
<h3>Multiplayer</h3>
<p>Captains act simultaneously. End Turn locks your orders until everyone is ready. Battles pause the campaign. Keep the host server running. Reopen a recent seat through Menu → Resume saved game in the same browser.</p>`;
