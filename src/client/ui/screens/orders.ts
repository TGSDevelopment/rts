import {
  type Fleet,
  type Game,
  fleet,
  has,
  specs,
  stats,
  vessel,
} from "../../../game/core/world.js";
import { button, esc, hint, rowItem } from "../ui.js";
import {
  trainingBlock,
  drillLimit,
  drillGain,
} from "../../../game/fleet/training.js";
import { rescuePlan, returnDelay } from "../../../game/combat/recovery.js";
import { detached } from "../../../game/fleet/automation.js";
import {
  coordinate,
  placement,
  reefs,
  squares,
  type Salvo,
} from "../../../game/combat/salvo.js";

export function rescueNotice(g: Game, s: Fleet) {
  const r = rescuePlan(g, s);
  if (!r.home)
    return "No friendly port. Defeat or disablement means permanent loss.";
  return `Afloat ships retreat on defeat. Ship’s boats save up to ${r.boats} disabled hulls that started at 35% or better. ${r.critical} below 35%. Extra tows · ${r.support} plus one per survivor. Highest ranks first.`;
}
export function recoveryList(g: Game, i: number) {
  const waiting = g.players[i].recovery;
  if (!waiting?.length) return "";
  return (
    "<h3>Returning for repairs</h3>" +
    waiting
      .map(({ fleet: s, ready }) =>
        rowItem(
          esc(s.name) +
            "<small>" +
            s.members
              .map((h) => esc(h.name ?? specs[h.kind].name) + " №" + h.serial)
              .join(", ") +
            "</small>",
          ready > g.turn ? "Turn " + ready : "Needs an open berth",
        ),
      )
      .join("")
  );
}
export function returnNotice(turn: number) {
  return (
    "Returns from turn " + (turn + returnDelay) + " at a free friendly berth."
  );
}
function exercises(g: Game, s: Fleet) {
  const reason = trainingBlock(g, s);
  return (
    rowItem(
      "Fleet exercises",
      button(
        "exercise",
        s.training ? "Stop training" : "Train fleet",
        s.training ? "chosen" : "gold",
        "",
        !s.training && !!reason,
      ),
    ) +
    hint(
      `+${drillGain} XP per ship each idle turn, up to ${drillLimit} XP. Costs ${stats(s).burn} stores. Moving pauses drills. Battle ends them.`,
    ) +
    hint(
      s.members
        .map(
          (h) =>
            esc(h.name ?? specs[h.kind].name) +
            " №" +
            h.serial +
            " · " +
            h.xp +
            " XP",
        )
        .join(" / "),
    ) +
    (reason ? hint(reason) : "")
  );
}
export function automation(g: Game, s: Fleet) {
  const away = detached(g, s),
    run = s.shuttle;
  const watch = run && vessel(g, run.target);
  const stores = (v: Fleet) =>
    Math.floor((v.food * 100) / stats(v).cap) + "% stores";
  let html =
    '<div class="standing"><small>' +
    esc(s.name) +
    " · " +
    stores(s) +
    "</small>";
  if (s.autoNote) html += hint(esc(s.autoNote));
  html += exercises(g, s);
  if (s.training) return html + "</div>";
  if (!run)
    html +=
      rowItem(
        "Explore automatically",
        `<button class="exploreSwitch${s.explore ? " chosen" : ""}" role="switch" aria-label="Automatic exploration" aria-checked="${!!s.explore}" data-act="explore">${s.explore ? "On" : "Off"}</button>`,
      ) +
      hint(
        "Use remaining moves at turn end to chart new waters. Pause near enemies and keep enough stores to return.",
      );
  html += "<h3>Auto resupply</h3>";
  if (run?.slot !== undefined) {
    html +=
      hint(
        "Assigned to " +
          esc(watch?.name ?? "fleet") +
          ". The supply ship will rejoin its fleet when it catches up.",
      ) +
      (watch?.restock ? button("recall", "Recall and disable", "wide") : "");
  } else if (away) {
    html +=
      hint(
        esc(away.autoNote ?? "Supply ship underway") +
          ". The ship tracks your fleet even if you move.",
      ) +
      (s.restock
        ? button("recall", "Recall and disable · " + s.restock + "%", "wide")
        : hint("Returning to formation."));
  } else if (has(s, "supply")) {
    const solo = s.members.length === 1;
    const targets = fleet(g, s.owner).filter((v) => v !== s && !v.shuttle);
    if (solo)
      html +=
        '<label>Supply fleet<select id="recipient">' +
        targets
          .map(
            (v) =>
              '<option value="' +
              v.id +
              '" ' +
              (v === watch ? "selected" : "") +
              ">" +
              esc(v.name) +
              " · " +
              stores(v) +
              "</option>",
          )
          .join("") +
        "</select></label>";
    html += hint(
      (solo
        ? "Serve the selected fleet"
        : "Dispatch one supply ship from this fleet") +
        " at or below the threshold. It sails to the nearest reachable stocked harbor, then follows the fleet. Keep enough stores for the outward leg.",
    );
    html +=
      '<label>Stores threshold<input id="threshold" type="range" min="10" max="90" value="' +
      (s.restock ?? 40) +
      '"><output id="level">' +
      (s.restock ?? 40) +
      "%</output></label>" +
      button(
        "resupply",
        s.restock ? "Update route" : "Enable auto resupply",
        "gold wide",
        "",
        solo && !targets.length,
      ) +
      (s.restock ? button("recall", "Disable auto resupply", "wide") : "");
  } else
    html += hint(
      "Add a supply ship to dispatch it from this fleet, or assign a lone supply ship to serve this fleet.",
    );
  return html + "</div>";
}

export const plot = { slot: 0, vertical: false, flare: false, home: false };
export function resetPlot() {
  Object.assign(plot, { slot: 0, vertical: false, flare: false, home: false });
}
export function fogSalvo(
  b: Salvo,
  side: number,
  enemy: Fleet,
  practice = false,
) {
  const me = b.boards[side],
    other = b.boards[1 - side];
  const setup = b.turn === -1,
    placing = setup && !me.ready,
    active = b.turn === side;
  const flare = active && plot.flare && !!me.flares;
  const slot = me.layout[plot.slot] ? plot.slot : 0;
  function grid(home: boolean) {
    const chart = home ? other : me;
    const cells = squares.map((p) => {
      const hit = chart.shots.find((s) => s.cell === p);
      const reef = reefs.includes(p),
        wreck = chart.shots.some((s) => s.wreck?.includes(p));
      const ship = home ? me.layout.findIndex((h) => h.includes(p)) : -1;
      const scan = chart.scans.find((s) => s.cell === p);
      const enabled = home
        ? placing && !!placement(me.layout, slot, p, plot.vertical)
        : active && !reef && (flare ? !scan : !hit);
      const style = reef
        ? "reef"
        : wreck
          ? "wreck"
          : hit?.hit
            ? "hit"
            : hit
              ? "miss"
              : ship >= 0
                ? placing && ship === slot
                  ? "hull chosen"
                  : "hull"
                : "";
      const state = reef
        ? "reef"
        : wreck
          ? "disabled"
          : hit?.hit
            ? "hit"
            : hit
              ? "miss"
              : ship >= 0
                ? (me.ships[ship].name ?? specs[me.ships[ship].kind].name)
                : "unsearched";
      const symbol = reef
        ? "▲"
        : wreck
          ? "✕"
          : hit?.hit
            ? "✹"
            : hit
              ? "•"
              : ship >= 0
                ? String(ship + 1)
                : "";
      return button(
        (home ? "place" : flare ? "flare" : "fire") + "-" + p,
        symbol + (scan ? "<sup>" + scan.count + "</sup>" : ""),
        style,
        coordinate(p) +
          " " +
          state +
          (scan ? " · " + scan.count + " unhit sections nearby" : ""),
        !enabled,
      );
    });
    const rows = "ABCDEFGH".split("").map((c) => "<span>" + c + "</span>");
    rows.unshift("<span></span>");
    for (let j = 0; j < 8; j++)
      rows.push(
        "<span>" + (j + 1) + "</span>",
        ...cells.slice(j * 8, j * 8 + 8),
      );
    const last = chart.shots.at(-1);
    const recent = last
      ? coordinate(last.cell) +
        " · " +
        (last.sunk
          ? specs[last.sunk].name + " disabled"
          : last.hit
            ? "Hit"
            : "Miss")
      : "No shots yet";
    return `<section class="${home ? "friendly" : "hostile"}"><h3>${home ? "Your anchorage" : esc(enemy.name)} <span>${setup ? "" : recent}</span></h3><div class="salvoGrid">${rows.join("")}</div></section>`;
  }
  const status = setup
    ? placing
      ? "Hide your fleet"
      : "Awaiting deployment"
    : active
      ? "Your fire · " + b.left + " left"
      : "Enemy fire";
  const controls = setup
    ? placing
      ? '<div class="hulls">' +
        me.ships
          .map((h, j) =>
            button(
              "plot-" + j,
              j +
                1 +
                " · " +
                (h.name ?? specs[h.kind].name) +
                " (" +
                me.layout[j].length +
                ")",
              j === slot ? "chosen" : "",
            ),
          )
          .join("") +
        "</div>" +
        '<p>Choose a ship and tap its first square. Keep clear of reefs ▲ and other ships.</p><div class="salvoActions">' +
        button("rotate", plot.vertical ? "↓ Vertical" : "→ Horizontal") +
        button("scatter", "Shuffle") +
        button("ready", "Deploy", "gold") +
        "</div>"
      : hint("Your positions are locked. Waiting for the other captain.")
    : '<div class="salvoActions">' +
      button("homeGrid", plot.home ? "Target grid" : "My fleet", "swapGrid") +
      button("shell", "Fire", !flare ? "chosen" : "", "", !active) +
      button(
        "light",
        "Flare · " + me.flares,
        flare ? "chosen" : "",
        "",
        !active || !me.flares,
      ) +
      "</div>" +
      "<p>" +
      (flare
        ? "Spend one shot to count unhit sections in a 3 × 3 area."
        : "✹ Hit &nbsp; • Miss &nbsp; ✕ Disabled &nbsp; ▲ Reef &nbsp; · &nbsp; A flare costs one shot.") +
      "</p>";
  return `<div class="veil"><article role="dialog" aria-label="Fog Salvo" class="salvo ${setup ? "setup" : plot.home ? "showHome" : "showTarget"}">
  <div class="salvoTop"><div><small>Fog Salvo · ${setup ? "Deployment" : "Round " + b.round}</small><h2>${status}</h2></div><div id="deadline"></div>${practice ? button("mainMenu", "Exit practice") : ""}</div>
  <div class="charts">${grid(true)}${setup ? "" : grid(false)}</div>
  <div class="salvoTools">${controls}</div>
  <small>${b.first === side ? "You fire" : "They fire"} first · ${me.ships.filter((h) => h.end).length} vs ${enemy.members.length - me.shots.filter((s) => s.sunk).length} afloat · 3+ ships get a third shot</small>
  </article></div>`;
}
