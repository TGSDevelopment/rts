import {
  type Game,
  type Port,
  type Kind,
  specs,
  hull,
  stats,
  reach,
  reloadTime,
  sailingSpeed,
  turnRate,
  volley,
  LIMIT,
  fleet,
  dist,
} from "../../../game/core/world.js";
import { ironFor } from "../../../game/islands/economy.js";
import { workshop } from "./workshop.js";
import {
  capitalLimit,
  capacity,
  estimate,
  workFor,
} from "../../../game/islands/production.js";
import {
  designs,
  requiredRank,
  canBuild,
  buildCost,
} from "../../../game/islands/colony.js";
import { cost } from "../widgets/resources.js";

export type Draft = {
  kind: Kind;
  deck: boolean;
  ships: Kind[];
  launching?: boolean;
};
export const newDraft = (o?: Port): Draft => ({
  kind: o && o.level === 2 ? "frigate" : "scout",
  deck: false,
  ships: [],
});
export const design: Record<
  Kind,
  {
    role: string;
    use: string;
    masts: number[];
    guns: number;
    sail: number[];
    cannon: number[];
  }
> = {
  scout: {
    role: "Reconnaissance",
    use: "Scouts have five hexes of base sight and can claim islands. Use speed to cross an enemy’s stern.",
    masts: [295],
    guns: 3,
    sail: [152, 154],
    cannon: [263, 423],
  },
  trade: {
    role: "Commerce",
    use: "Carries up to 25 cargo per trade leg. Assign an escort before crossing contested waters.",
    masts: [183, 340],
    guns: 6,
    sail: [292, 185],
    cannon: [226, 413],
  },
  supply: {
    role: "Replenishment",
    use: "Transfers stores to adjacent fleets at sea, keeping 10 in reserve for its own voyage.",
    masts: [160, 326],
    guns: 2,
    sail: [328, 194],
    cannon: [286, 417],
  },
  brig: {
    role: "Patrol & escort",
    use: "Screens convoys and captures ports. Use its speed to get alongside heavier warships.",
    masts: [187, 350],
    guns: 5,
    sail: [292, 199],
    cannon: [207, 402],
  },
  frigate: {
    role: "Heavy escort",
    use: "Engage at long range. Turn broadside to fire, then cross the stern for a raking volley.",
    masts: [146, 276, 394],
    guns: 11,
    sail: [217, 188],
    cannon: [250, 392],
  },
  line: {
    role: "Line of battle",
    use: "One per navy, including construction and recovery. Its 40 fittings support a fast flagship or an armored gun platform.",
    masts: [147, 277, 395],
    guns: 13,
    sail: [230, 161],
    cannon: [234, 391],
  },
};
// The engraved plates are six separate drawings in a 3 × 2 sheet.
export function miniature(k: Kind) {
  const n = designs.indexOf(k);
  return `<span class="profile" style="background-position:${(n % 3) * 50}% ${n < 3 ? 0 : 100}%" aria-hidden="true"></span>`;
}
function leader(
  label: string,
  x: number,
  y: number,
  right: boolean,
  ty: number,
) {
  const tx = right ? 581 : 19,
    elbow = right ? 469 : 131;
  return `<path d="M${tx} ${ty}H${elbow}L${x} ${y}" stroke="#74351f" stroke-width="1.6" fill="none"/><circle cx="${x}" cy="${y}" r="4" fill="#9a4129" stroke="#fff2ca" stroke-width="2"/><text x="${tx}" y="${ty - 6}" text-anchor="${right ? "end" : "start"}">${label}</text>`;
}
function elevation(k: Kind) {
  const n = designs.indexOf(k),
    d = design[k];
  // Map source-space landmarks into a 320px square centred in the drawing.
  const xy = (v: number[]) => [140 + v[0] * 0.625, v[1] * 0.625];
  const [sx, sy] = xy(d.sail),
    [gx, gy] = xy(d.cannon);
  return (
    `<svg x="140" width="320" height="320" viewBox="${(n % 3) * 512} ${n < 3 ? 0 : 512} 512 512" overflow="hidden"><image href="images/plates.png" width="1536" height="1024"/></svg>` +
    leader("Sails", sx, sy, false, 84) +
    leader("Stern", 175, n < 3 ? 247 : 235, false, 209) +
    leader(
      "Bowsprit",
      426,
      k === "trade"
        ? 210
        : n < 3
          ? 225
          : k === "line"
            ? 187
            : k === "brig"
              ? 201
              : 193,
      true,
      126,
    ) +
    leader(d.guns < 4 ? "Light guns" : "Gunports", gx, gy, true, 271)
  );
}
function deckPlan(k: Kind) {
  const d = design[k],
    beam = k === "scout" ? 0.72 : k === "line" ? 1.12 : 1;
  const outline =
    "M84 111Q100 102 137 102C300 95 438 80 514 160C438 240 300 225 137 218Q100 218 84 209Z";
  const battery = Array.from({ length: d.guns }, (_, j) => {
    const x = 146 + (j * 275) / (d.guns - 1);
    return `<g transform="translate(${x} ${Math.abs(270 - x) * 0.055 + (x > 390 ? 5 : 0)})"><rect x="-6" y="104" width="12" height="23" fill="#995133"/><path d="M-4 116 -3 87H3L4 116Z" fill="#364143"/></g>`;
  }).join("");
  const mast = d.masts
    .map(
      (x) =>
        `<circle cx="${x}" cy="160" r="11" fill="#bb773e"/><circle cx="${x}" cy="160" r="6" fill="#503822"/>`,
    )
    .join("");
  const hatch =
    k === "scout"
      ? 209
      : k === "brig" || k === "trade" || k === "supply"
        ? 250
        : 211;
  return (
    `<g transform="translate(0 160) scale(1 ${beam}) translate(0 -160)" fill="#dcb77b" stroke="#473729" stroke-width="2">
 <path d="M480 157 564 160 480 163Z"/><path d="${outline}" stroke-width="6"/>
 <path d="${outline}" transform="translate(18 13) scale(.935 .92)" fill="#efcd93"/>
 <path d="${Array.from({ length: 9 }, (_, i) => "M93 " + (120 + i * 10) + "h" + (391 - 9 * Math.abs(4 - i))).join("")}" stroke="#936439" stroke-width=".8"/>
 <path d="M130 106V214M438 118V202M447 120V200M108 144V176" fill="none" stroke-width="4"/>
 <rect x="${hatch - 24}" y="140" width="48" height="40" fill="#995133"/>
 <path d="${[0, 1, 2, 3, 4, 5, 6].map((i) => "M" + (hatch - 18 + i * 6) + " 144v32").join("")}" stroke="#e5b771"/>
 <circle cx="109" cy="160" r="10" fill="none" stroke-width="4"/>
 ${battery}<g transform="translate(0 320) scale(1 -1)">${battery}</g>${mast}
 </g>` +
    leader("Helm", 109, 160, false, 54) +
    leader("Hold hatch", hatch, 160, false, 278) +
    leader("Cannons", 421, 160 - 54 * beam, true, 54) +
    leader("Mast", d.masts.at(-1)!, 160, true, 278)
  );
}
export function plate(k: Kind, deck: boolean) {
  return `<div class="blueprint"><div class="plateHead"><small>Plate 0${designs.indexOf(k) + 1}</small><div><button data-act="plan-side" aria-pressed="${!deck}">Profile</button><button data-act="plan-deck" aria-pressed="${deck}">Deck plan</button></div></div>
 <svg viewBox="0 0 600 320" class="diagram" role="img" aria-label="${specs[k].name} ${deck ? "upper deck with helm, cannons, mast and hold" : "profile with sails, stern, bowsprit and gunports"}">${deck ? deckPlan(k) : elevation(k)}</svg>
 <div class="plateFoot"><strong>${specs[k].name}</strong><span>${design[k].role}</span></div></div>`;
}
function particulars(k: Kind) {
  const v = specs[k],
    h = hull(k);
  const rows = [
    ["Hull", v.hp + " HP"],
    ["Power", v.power],
    ["Speed", v.speed + " hex / turn"],
    ["Capacity", v.cap + " stores"],
    ["Consumption", v.burn + " / hex"],
    ["Endurance", Math.floor(v.cap / v.burn) + " hex"],
    ["Crew", v.crew],
    ["Sight", k === "scout" ? "5 hex" : "3 hex"],
    ["Gun range", reach(h) + " units"],
    ["Broadside", volley(h) + " damage"],
    ["Stern rake", volley(h, 1.8) + " damage"],
    ["Reload", reloadTime(h) + " s"],
    ["Battle speed", sailingSpeed(h) + " units / s"],
    ["Turn rate", Math.round((turnRate(h) * 180) / Math.PI) + "° / s"],
  ];
  return (
    '<div class="specs">' +
    rows
      .map(
        ([name, value], j) =>
          (j === 0
            ? "<h3>Ship particulars</h3>"
            : j === 8
              ? "<h3>Battle · full stores</h3>"
              : "") + `<div>${name}<b>${value}</b></div>`,
      )
      .join("") +
    "</div>"
  );
}
export function harbor(g: Game, i: number, o: Port, d: Draft) {
  const k = d.kind,
    p = g.players[i],
    locked = !canBuild(o, k),
    staged = d.ships.length > 0,
    limit = capitalLimit(g, i, [...d.ships, k]);
  const list = staged ? d.ships : [k],
    t = stats({ members: list.map(hull) }),
    total = buildCost(i, list);
  const metal = ironFor(p, list);
  const missing = p.gold < total.gold || p.wood < total.wood;
  const blocked = d.launching
    ? "Queuing…"
    : capitalLimit(g, i, list)
      ? "One per navy"
      : p.accounts && p.accounts.iron < metal
        ? "Insufficient iron"
        : list.some((v) => !canBuild(o, v))
          ? "Requires level " + requiredRank[k]
          : (o.yard?.length ?? 0) >= capacity
            ? "Queue full"
            : missing
              ? "Insufficient resources"
              : g.paused || p.done
                ? "Waiting for orders"
                : "";
  const ships = designs
    .map(
      (v) =>
        `<button class="design" data-act="design-${v}" aria-pressed="${v === k}">${miniature(v)}<span>${specs[v].name}<small>${canBuild(o, v) ? design[v].role : "Locked · Level " + requiredRank[v]}</small></span></button>`,
    )
    .join("");
  const slots = Array.from({ length: LIMIT }, (_, j) =>
    d.ships[j]
      ? `<button data-act="unstage-${j}" ${d.launching ? "disabled" : ""} title="Remove ${specs[d.ships[j]].name}" aria-label="Remove ${specs[d.ships[j]].name}">${miniature(d.ships[j])} <b>×</b></button>`
      : `<span>${j + 1}</span>`,
  ).join("");
  const docked = fleet(g, i).filter((s) => dist(o.p, s.p) === 1);
  return `<div class="harbor">
 <div class="catalog"><h3>Hull designs</h3>${ships}</div>
 <div class="drawing">${plate(k, d.deck)}<p>${design[k].use}</p>
 <div class="addHull">${cost(buildCost(i, [k]), p)}<button data-act="stage" ${locked || limit || d.launching || list.length >= LIMIT ? "disabled" : ""}>${locked ? "Level " + requiredRank[k] + " required" : limit ? "One per navy" : list.length >= LIMIT ? "Fleet full" : "+ Stage ship"}</button></div></div>
 ${particulars(k)}</div>
 <div class="slip"><div><h3>Fleet staging &nbsp; ${d.ships.length} / ${LIMIT}</h3><div class="slots">${slots}</div></div>
 <div class="projected"><small>${staged ? "Staged fleet" : "Single ship"} · ${t.max} hull</small><strong>${t.power} power &nbsp;·&nbsp; ${t.speed} moves &nbsp;·&nbsp; ${Math.floor(t.cap / t.burn)} hex range</strong><span>${estimate(g, o, "yard", workFor(list))}${p.accounts ? " · Iron " + metal + " / " + p.accounts.iron : ""} · ${total.crew} crew needed at launch${p.crew < total.crew ? " · Train more crew" : ""}</span></div>
 <div class="launch">${cost(total, p)}<button class="gold" data-act="build-${o.p}-${list[0]}" ${blocked ? "disabled" : ""}>${blocked || (staged ? "Queue fleet" : "Queue ship")}</button></div></div>
 ${workshop(g, o, "yard")}
 ${docked.length ? `<div class="moored"><h3>Alongside</h3>${docked.map((s) => `<button data-act="edit-${s.id}">${s.name} · ${s.members.length} / ${LIMIT}</button>`).join("")}</div>` : ""}`;
}
