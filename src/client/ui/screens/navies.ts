import {
  type Game,
  type Fleet,
  type Navy,
  stats,
} from "../../../game/core/world.js";
import {
  type Admiral,
  admirals,
  officers,
} from "../../../game/fleet/captains.js";
import { captained, commands, navyOf } from "../../../game/fleet/navies.js";

export type NavyDraft = {
  id?: number;
  name: string;
  units: number[];
  admiral?: Admiral;
};

function effects(id: Admiral) {
  const { power, speed } = admirals[id];
  const strength = `${power > 0 ? "+" : ""}${power} power`;
  const movement = speed > 0 ? "+1 hex/turn" : "−1 hex/turn";
  const gain = power > 0 ? strength : speed ? movement : "−1 store/hex (min 1)";
  return `<b>${gain}</b> · <em>${power > 0 ? movement : strength}</em>`;
}

function colors(n: Pick<Navy, "admiral">) {
  return n.admiral
    ? `Adm. ${admirals[n.admiral].name} · ${effects(n.admiral)}`
    : "No admiral";
}

export function navyLink(g: Game, s: Fleet) {
  const n = navyOf(g, s);
  if (n)
    return `<div class="commandLink flagLine"><span><strong>${n.name}</strong> · ${colors(n)}</span><button data-act="editNavy-${n.id}">Manage group</button></div>`;
  if (s.members[0]?.admiral)
    return `<div class="commandLink flagLine"><span>${colors(s.members[0])}</span></div>`;
  return "";
}

function roll(g: Game, s: Fleet) {
  const names = s.members.flatMap((h) =>
    h.captain ? [officers[h.captain].name] : [],
  );
  return `<strong>${s.name}</strong><small>${s.members.length} ship${s.members.length === 1 ? "" : "s"} · ${names.join(", ") || "No captain"}${g.ships.includes(s) ? "" : " · Recovering"}</small>`;
}

function heading(title: string, back: string, label: string) {
  return `<div class="flagBook"><button class="flagBack" data-act="${back}">‹ ${label}</button><h1>${title}</h1>`;
}

export function navyList(g: Game, owner: number) {
  const groups = g.players[owner].navies ?? [],
    ships = commands(g, owner);
  const free = ships.filter((s) => !s.navy);
  const cards = groups.map((n) => {
    const members = ships.filter((s) => s.navy === n.id);
    return `<section class="flagCard"><div class="flagRow"><h2>${n.name}</h2><button data-act="editNavy-${n.id}">Manage</button></div>
      <p>${colors(n)}</p>${members.map((s) => `<div>${roll(g, s)}</div>`).join("")}</section>`;
  });
  return (
    heading("Navy groups", "fleet", "Fleets") +
    `
    <p>Post a captain aboard at least one ship in each fleet. An admiral then commands the whole group. Fleets still sail under separate orders.</p>
    <div class="flagGrid">${cards.join("")}</div>
    <div class="flagRow"><h2>Independent fleets</h2><button class="gold" data-act="editNavy" ${free.some(captained) ? "" : "disabled"}>Form group</button></div>
    ${free.map((s) => `<div class="flagRow"><div>${roll(g, s)}</div>${captained(s) ? "<b>Eligible</b>" : g.ships.includes(s) ? `<button data-act="postCaptain-${s.id}">Assign captain</button>` : ""}</div>`).join("") || "<p>All fleets are grouped. Release a fleet under Manage to form a new group.</p>"}
    </div>`
  );
}

export function editNavy(g: Game, owner: number, id: number): NavyDraft {
  const groups = g.players[owner].navies ?? [];
  const group = groups.find((n) => n.id === id);
  const eligible = commands(g, owner).filter(
    (s) => s.navy === group?.id && captained(s),
  );
  let number = groups.length + 1;
  while (groups.some((n) => n.name.toLowerCase() === "navy group " + number))
    number++;
  return {
    id: group?.id,
    name: group?.name ?? "Navy Group " + number,
    units: eligible.filter((_, j) => group || !j).map((s) => s.id),
    admiral: group?.admiral,
  };
}

function appointment(groups: Navy[], draft: NavyDraft, id?: Admiral) {
  const busy = id && groups.find((n) => n.id !== draft.id && n.admiral === id);
  const a = id && admirals[id];
  return `<button data-act="navyFlag-${id ?? "none"}" aria-pressed="${draft.admiral === id}" ${busy ? "disabled" : ""}>
    <strong>${a ? a.name : "No admiral"}</strong>
    <small>${busy ? "Posted to " + busy.name : a ? a.doctrine + " · " + effects(id) : "Captains retain their own bonuses."}</small></button>`;
}

function pickFleet(g: Game, s: Fleet, draft: NavyDraft) {
  const selected = draft.units.includes(s.id);
  const k = stats({
    members: s.members.map((h) => ({
      ...h,
      admiral: selected ? draft.admiral : undefined,
    })),
  });
  return `<button data-act="navyMember-${s.id}" aria-pressed="${selected}">${roll(g, s)}
    <small>${k.power} power · ${k.speed} hex/turn · ${k.burn} store${k.burn === 1 ? "" : "s"}/hex</small></button>`;
}

export function navyEditor(g: Game, owner: number, draft: NavyDraft) {
  const groups = g.players[owner].navies ?? [];
  const ships = commands(g, owner).filter(
    (s) => captained(s) && (!s.navy || s.navy === draft.id),
  );
  const count = ships.reduce(
    (v, s) => v + (draft.units.includes(s.id) ? s.members.length : 0),
    0,
  );
  const locked = g.paused || g.players[owner].done;
  const flags = Object.keys(admirals) as Admiral[];
  return (
    heading(
      draft.id ? "Manage navy group" : "Form navy group",
      "navies",
      "Navy groups",
    ) +
    `
    <div class="registry" data-ship="navy-${draft.id ?? 0}"><div><label for="navyName">Group name</label><div><input id="navyName" maxlength="30" value="${draft.name}" autocomplete="off"></div></div></div>
    <div class="flagGrid">
      <section><h2>Fleets · ${draft.units.length} selected</h2>${ships.map((s) => pickFleet(g, s, draft)).join("")}
      <p>Only captained fleets are eligible. Losing the last captain releases a fleet.</p></section>
      <section><h2>Admiral · per ship</h2>
      ${flags.map((id) => appointment(groups, draft, id)).join("")}${appointment(groups, draft)}</section>
    </div>
    <p>Speed penalties apply immediately. Changing admirals won’t restore moves this turn. Extra moves arrive next turn.</p>
    <div class="flagRow"><strong>${count} ship${count === 1 ? "" : "s"} under command</strong>
      <button class="gold" data-act="saveNavy" ${!count || locked ? "disabled" : ""}>${draft.id ? "Save changes" : "Form group"}</button></div>
    ${draft.id ? `<details><summary>Disband group…</summary><p>All fleets will sail independently and keep their captains.</p><button data-act="disbandNavy-${draft.id}" ${locked ? "disabled" : ""}>Confirm disband</button></details>` : ""}
    </div>`
  );
}
