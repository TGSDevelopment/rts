import { type Layer, layerMark, accord } from "./layers.js";
import { catchSize } from "../../game/environment/whales.js";
import { chartIsland } from "./shores.js";
import { report } from "../../game/environment/explorers.js";
import {
  phase,
  warning,
  course,
  nextEye,
} from "../../game/environment/weather.js";

import { site, tradeGold, charters } from "../../game/islands/strategy.js";
import { rankSuffix } from "../../game/fleet/refit.js";
import {
  type Game,
  blockaded,
  type Fleet,
  type Port,
  type Pos,
  clearWater,
  canMove,
  has,
  land,
  guard,
  stats,
  fleet,
  ports,
  vessel,
  tradeLane,
  dist,
  W,
  col,
  row,
  H,
} from "../../game/core/world.js";
import { button, icon } from "../ui/ui.js";
import { amount } from "../ui/widgets/resources.js";
import { rank, yields } from "../../game/islands/colony.js";

import { peaceful, dividend } from "../../game/diplomacy/diplomacy.js";
import { commerce } from "../../game/fleet/research.js";
import { network } from "../../game/islands/production.js";

export const compactMap = matchMedia(
  "(max-width: 1179px), (max-height: 599px)",
);
export const table = {
  folded:
    compactMap.matches || localStorage.getItem("blackwake-mini") === "folded",
  layer: "" as Layer,
  lastStorm: -1,
  active: localStorage.getItem("blackwake-map") !== "sea",
  ledger: false,
  showLanes: true,
};
export const railHeight = () => (innerWidth <= 960 ? 90 : 60);
export function deskBounds() {
  const w = innerWidth,
    h = innerHeight,
    top = railHeight();
  // Leave the instruments outside the clipping frame. On narrow screens crop
  // the two wooden margins to give the paper most of the available width.
  const width = w <= 700 ? w * 1.23 : w;
  const x = (w - width) / 2;
  return {
    top,
    width,
    x,
    height: h - top,
    left: x + 0.109 * width,
    right: x + 0.867 * width,
    upper: top + (h - top) * 0.077,
    lower: h - (h - top) * 0.078,
  };
}
export function insidePaper(x: number, y: number) {
  const b = deskBounds();
  return x >= b.left && x <= b.right && y >= b.upper && y <= b.lower;
}
const desk = new Image(),
  etchings = new Image();
desk.src = "images/desk.png";
etchings.src = "images/etchings.png";
export const paperAssets = Promise.all([desk.decode(), etchings.decode()]);
export function paper(c: CanvasRenderingContext2D) {
  const b = deskBounds();
  c.fillStyle = "#141917";
  c.fillRect(0, 0, innerWidth, innerHeight);
  c.drawImage(desk, b.x, b.top, b.width, b.height);
  c.beginPath();
  c.rect(b.left, b.upper, b.right - b.left, b.lower - b.upper);
  c.clip();
  const centerX = (b.left + b.right) * 0.5,
    cy = b.upper + 25;
  c.save();
  c.translate(centerX, cy);
  c.fillStyle = "#643c24";
  c.textAlign = "center";
  c.font = "700 13px Cinzel, Georgia";
  c.fillText("C a p t a i n ’ s   C h a r t", 0, 3);
  c.strokeStyle = "#76461e96";
  c.lineWidth = 1;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(97 * s, 0);
    c.lineTo(160 * s, 0);
    c.stroke();
  }
  c.restore();
  if (innerWidth < 675) return;
  c.save();
  c.translate(b.left + 78, b.upper + 76);
  for (let j = 0; j < 16; j++) {
    c.rotate(Math.PI / 8);
    const len = [55, 26, 37, 26][j % 4];
    c.strokeStyle = "#783c2270";
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, innerWidth);
    c.globalAlpha = 0.23;
    c.stroke();
    c.globalAlpha = 0.85;
    c.fillStyle = j % 4 ? "#5b372176" : "#5d2f1ce0";
    c.beginPath();
    c.moveTo(-4, 0);
    c.lineTo(0, len);
    c.lineTo(5, 0);
    c.closePath();
    c.stroke();
    c.lineTo(0, 0);
    c.lineTo(0, len);
    c.fill();
  }
  for (const r of [23, 30, 33, 45]) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.font = "bold 13px Georgia";
  c.textAlign = "center";
  c.fillText("N", 0, -55);
  c.restore();
}
const ink = "#402614",
  red = "#912d1a",
  teal = "#0d5552";
function print(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color = ink,
) {
  c.font = font;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = 3;
  c.lineJoin = "round";
  c.strokeStyle = "#eac692aa";
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function vignette(
  c: CanvasRenderingContext2D,
  k: number,
  x: number,
  y: number,
  size: number,
) {
  const [sx, sy, sw, sh] = [
    [0, 190, 628, 394],
    [632, 198, 630, 337],
    [0, 694, 610, 437],
    [626, 621, 636, 532],
  ][k];
  const height = (size * sh) / sw;
  c.drawImage(
    etchings,
    sx,
    sy,
    sw,
    sh,
    x - size * 0.5,
    y - height * 0.5,
    size,
    height,
  );
}
export function portMark(
  c: CanvasRenderingContext2D,
  o: Port,
  p: Pos,
  z: number,
  i: number,
) {
  const { x, y } = p,
    base = o.level === 2;
  const k = o.level ? 0 : o.art;
  const size = z * (base ? 155 : o.level ? 118 : k === 1 ? 115 : 82);
  const color = o.owner < 0 ? ink : o.owner === i ? teal : red;
  c.save();
  if (o.seen) c.globalAlpha = 0.56;
  if (z < 0.33) {
    if (o.level) {
      c.fillStyle = color;
      c.fillRect(x - 6, y - 6, 12, 12);
      c.strokeStyle = "#ffedbb";
      c.strokeRect(x - 6, y - 6, 12, 12);
    } else vignette(c, k, x, y, 16);
  } else {
    if (!chartIsland(c, o, { x, y: y - 8 * z }, 115 * z))
      vignette(c, k, x, y - 8 * z, size);
    if (o.level) {
      // A pennant above the island stays clear of adjacent fleet labels.
      c.save();
      c.translate(x + size * 0.21, y - size * 0.23);
      c.fillStyle = color;
      c.strokeStyle = "#f6db98";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-11, -12);
      c.lineTo(11, -12);
      c.lineTo(11, 7);
      c.lineTo(0, 14);
      c.lineTo(-11, 7);
      c.closePath();
      c.fill();
      c.stroke();
      c.font = "bold 16px Georgia";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#fff5d7";
      c.fillText(String(rank(o)), 0, -1);
      c.restore();
    }
    if (
      (z > 0.62 || o.level) &&
      x > deskBounds().left + 40 &&
      x < deskBounds().right - 40
    ) {
      print(
        c,
        o.name,
        x,
        y + size * 0.3 + (o.level ? 13 : k === 1 ? 0 : 4),
        o.level
          ? "bold " + Math.min(21, Math.max(13, 18 * z)) + "px Georgia"
          : "italic " + Math.min(18, Math.max(12, 15 * z)) + "px Georgia",
        color,
      );
      if (o.seen || o.level || z > 0.78)
        print(
          c,
          o.seen
            ? "T" + o.seen
            : !o.level
              ? site(o).name
              : o.owner === i
                ? o.stock + " stores"
                : base
                  ? "Naval base"
                  : "Outpost",
          x,
          y + size * 0.3 + (o.level ? 30 : 21),
          "500 11px Inter",
          color,
        );
    }
  }
  c.restore();
}
export function shipMark(
  c: CanvasRenderingContext2D,
  s: Fleet,
  p: Pos,
  z: number,
  i: number,
  selected: boolean,
  moving: boolean,
) {
  const { x, y } = p,
    own = s.owner === i,
    color = own ? teal : red,
    n = s.members.length;
  if (z >= 0.41) {
    const width = (selected ? 100 : 76) * z;
    vignette(c, 3, x, y - 6 * z, width);
    if (!moving && z > 0.64) {
      const label = s.name + rankSuffix(s);
      c.font = "bold 14px Georgia";
      const l = c.measureText(label).width + 19;
      c.fillStyle = color;
      c.fillRect(x - l / 2, y + width * 0.32, l, 20);
      c.fillStyle = "#fff0cc";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(label, x, y + width * 0.32 + 10);
    }
  }
  if (selected && z < 0.41) {
    c.beginPath();
    c.arc(x, y, 11, 0, Math.PI * 2);
    c.strokeStyle = teal;
    c.lineWidth = 1.7;
    c.stroke();
  }
  const a = x + (z < 0.41 ? 0 : 30 * z),
    b = y - (z < 0.41 ? 0 : 31 * z);
  c.beginPath();
  c.arc(a, b, z < 0.41 ? 6 : 10, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = "#efd49f";
  c.lineWidth = 1.25;
  c.stroke();
  if (z >= 0.41) {
    c.fillStyle = "#fff3d9";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "500 11px Inter";
    c.fillText(String(n), a, b + 0.5);
  }
}
// Label crowded anchorages from the outside in, leaving other markers clickable.
type LabelBox = { x: number; y: number; w: number; h: number; p: number };
let labels: LabelBox[] = [];
export function overviewHit(x: number, y: number) {
  return labels.find(
    (box) =>
      x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h,
  )?.p;
}
function overviewTitle(g: Game, i: number, v: Port | Fleet) {
  const mark = layerMark(table.layer, g, i, v);
  if (mark) return mark.label + " · " + v.name;
  if ("members" in v) return v.members.length + " · " + v.name + rankSuffix(v);
  return (
    "Lv " + rank(v) + " · " + v.name + (v.owner === i ? " · " + v.stock : "")
  );
}
export function overviewLabels(
  c: CanvasRenderingContext2D,
  g: Game,
  i: number,
  project: (p: number) => Pos,
) {
  labels = [];
  const b = deskBounds();
  const right = Math.min(b.right, innerWidth - (table.ledger ? 300 : 0));
  const points = [
    ...ports(g, i),
    ...fleet(g, i),
    ...g.ships.filter((v) => v.owner !== i),
    ...g.ports.filter((o) => o.level && o.owner !== i),
  ];
  const avoid = points.map((v) => project(v.p));
  for (const v of points) {
    const { x, y } = project(v.p);
    if (!insidePaper(x, y)) continue;
    const ours = v.owner === i,
      color = ours ? teal : red;
    const id = overviewTitle(g, i, v);
    c.font = "bold 12px Georgia";
    const w = c.measureText(id).width + 12,
      h = 20;
    let found = false;
    for (const dy of [0, -23, 23, -46, 46, -69, 69]) {
      if (found) break;
      for (const r of x > innerWidth / 2 ? [1, -1] : [-1, 1]) {
        const left = x + (r < 0 ? -w - 24 : 24),
          top = y + dy - 10;
        if (
          left < b.left ||
          left + w > right ||
          top < b.upper + 38 ||
          top + h > b.lower - 48
        )
          continue;
        if (
          avoid.some(
            (p) =>
              p.x >= left - 10 &&
              p.x <= left + w + 10 &&
              p.y >= top - 10 &&
              p.y <= top + h + 10,
          )
        )
          continue;
        if (
          labels.some(
            (q) =>
              left < q.x + q.w + 2 &&
              left + w > q.x - 2 &&
              top < q.y + q.h + 2 &&
              top + h > q.y - 2,
          )
        )
          continue;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + r * 24, y + dy);
        c.strokeStyle = color;
        c.lineWidth = 0.85;
        c.stroke();
        c.fillStyle = "#efd299df";
        c.fillRect(left, top, w, h);
        c.fillStyle = color;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(id, left + w / 2, top + h / 2);
        labels.push({ x: left, y: top, w, h, p: v.p });
        found = true;
        break;
      }
    }
  }
}
const cache = new WeakMap<Game, Set<number>>();
export function status(g: Game, p: number) {
  if (!g.sight || clearWater(g)?.has(p)) return 2;
  if (!cache.has(g)) cache.set(g, new Set(g.sight.known));
  return cache.get(g)!.has(p) ? 1 : 0;
}
const routes = new WeakMap<Fleet, number[]>();
export function lane(g: Game, v: Fleet) {
  if (!v.route) return [];
  if (!routes.has(v))
    routes.set(v, [
      v.route.from,
      ...tradeLane(g, v.route.from, v.route.to),
      v.route.to,
    ]);
  return routes.get(v)!;
}
function entry(
  action: string,
  name: string,
  detail: string,
  sub: string,
  flag = false,
  active = false,
) {
  return button(
    action,
    "<b>" + name + "</b><span>" + detail + "</span><small>" + sub + "</small>",
    "entry" + (active ? " chosen" : "") + (flag ? " alert" : ""),
  );
}
export function logistics(g: Game, i: number, selected?: Fleet) {
  const ships = fleet(g, i),
    bases = ports(g, i),
    routes = ships.filter((s) => s.route);
  const enemies = g.ships.filter(
    (s) => s.owner !== i && !peaceful(g, i, s.owner),
  );
  const risks = routes.map((v) => {
    const r = v.route!,
      escort = guard(g, v);
    const risk = enemies.some((s) => lane(g, v).some((p) => dist(s.p, p) <= 3));
    const note =
      (blockaded(g, r)
        ? "Under siege · "
        : risk
          ? "Hostile sighted · "
          : lane(g, v).some((p) => status(g, p) !== 2)
            ? "Partly in fog · "
            : "") + (escort === v ? "Unguarded" : "Escort · " + escort.name);
    return entry(
      "find-" + v.id,
      v.name,
      land(g, r.from)!.name + " → " + land(g, r.to)!.name,
      r.cargo +
        " cargo · " +
        amount(
          "gold",
          tradeGold(v, r.from, r.to) +
            commerce(g.players[i], r.cargo, escort !== v) +
            dividend(g, i, r.cargo),
        ) +
        " · " +
        note,
      blockaded(g, r) || risk || escort === v,
    );
  });
  return (
    '<section id="ledger">' +
    button("ledger", icon("close"), "dismiss", "Close ledger") +
    "<h2>Quartermaster</h2>" +
    '<div class="quarterTools">' +
    button("admiralty", "Admiralty") +
    button(
      "supplyMap",
      "Supply map",
      table.layer === "supplyLayer" ? "chosen" : "",
    ) +
    "</div>" +
    (g.discovery
      ? "<h3>Explorers’ report · select to locate</h3>" +
        entry(
          "locate-" + g.discovery.p,
          land(g, g.discovery.p)!.name,
          report(g),
          "Send a scout or warship",
          true,
        )
      : "") +
    ((g.storms?.length ?? 0)
      ? "<h3>Weather · select to locate</h3>" +
        g
          .storms!.map((b) => {
            const next = nextEye(g, b);
            const atRisk = (p: number) =>
              dist(p, b.p) <= b.radius ||
              (next !== undefined && dist(p, next) <= b.radius);
            const exposed = ships.filter((s) => atRisk(s.p));
            const routesAtRisk = routes.filter((s) =>
              lane(g, s).some(atRisk),
            ).length;
            return entry(
              "weather-" + b.p,
              phase(g, b) + " · " + (col(b.p) + 1) + ", " + (row(b.p) + 1),
              course(g, b) +
                " · Turns " +
                b.starts +
                "–" +
                b.ends +
                " · Radius " +
                b.radius +
                " · " +
                exposed.length +
                " fleets · " +
                routesAtRisk +
                " routes",
              "Now or next turn · 40% risk · 10% in shelter",
              exposed.length > 0 || routesAtRisk > 0,
            );
          })
          .join("")
      : "") +
    "<h3>Fleets &nbsp; " +
    ships.length +
    "</h3>" +
    ships
      .map((v) => {
        const k = stats(v),
          range = Math.floor(v.food / k.burn);
        const task = v.voyage
          ? charters[v.voyage.kind].role +
            " " +
            v.voyage.count +
            "/" +
            charters[v.voyage.kind].goal
          : v.route
            ? "Trading"
            : v.escort
              ? "Guarding " + vessel(g, v.escort)?.name
              : has(v, "supply")
                ? "Supply"
                : has(v, "trade")
                  ? "Merchant"
                  : v.members.every((h) => h.kind === "scout")
                    ? "Scout"
                    : "Patrol";
        return entry(
          "find-" + v.id,
          v.name + rankSuffix(v),
          v.members.length +
            (v.members.length === 1 ? " ship · " : " ships · ") +
            k.hp +
            "/" +
            k.max +
            " hull · " +
            canMove(v) +
            " moves" +
            (warning(g, v) ? " · " + warning(g, v) : ""),
          (v.autoNote ||
            (v.explore
              ? "Exploring"
              : v.restock
                ? "Resupply at " + v.restock + "%"
                : task)) +
            " · " +
            v.food +
            " stores · " +
            range +
            " hex range",
          range <= k.speed || !!warning(g, v),
          selected === v,
        );
      })
      .join("") +
    "<h3>Ports &nbsp; " +
    bases.length +
    "</h3>" +
    bases
      .map((o) =>
        entry(
          "port-" + o.p,
          o.name,
          (o.level === 1 ? "Outpost" : "Base") +
            " · Lv " +
            rank(o) +
            " · " +
            amount("food", o.stock) +
            " · Supply " +
            network(g, o).score,
          (() => {
            if (o.siege)
              return (
                "Under siege · " +
                o.siege.progress +
                "/" +
                o.siege.goal +
                " advances"
              );
            const y = yields(o);
            return (
              "Per turn · " +
              amount("gold", "+" + y.gold) +
              " " +
              amount("wood", "+" + y.wood) +
              " " +
              amount(
                "food",
                (y.food - y.upkeep < 0 ? "" : "+") + (y.food - y.upkeep),
              ) +
              " · " +
              (o.pop ?? 0) +
              " settlers"
            );
          })(),
          o.stock < 20,
        ),
      )
      .join("") +
    "<h3>Trade &nbsp; " +
    routes.length +
    "</h3>" +
    (risks.join("") ||
      "<p>No active routes. Select a merchant beside a port to start trading.</p>") +
    ((g.whales?.length ?? 0) > 0
      ? "<h3>Whales in sight</h3>" +
        g
          .whales!.map((p) =>
            entry(
              "locate-" + p,
              "Pod · " + (col(p) + 1) + ", " + (row(p) + 1),
              "Fish within one hex for up to " +
                catchSize +
                " stores at turn end.",
              "Calm water only",
            ),
          )
          .join("")
      : "") +
    "<h3>Contacts &nbsp; " +
    enemies.length +
    "</h3>" +
    enemies
      .map((v) =>
        entry(
          "find-" + v.id,
          v.name,
          v.members.length +
            (v.members.length === 1 ? " ship · " : " ships · ") +
            stats(v).power +
            " power",
          "In sight",
          true,
        ),
      )
      .join("") +
    "</section>"
  );
}
function legend(g: Game, i: number) {
  const layer = table.layer;
  if (!layer) return "";
  const entries = {
    supplyLayer: "<span>Supply</span><b>0</b><i></i><b>100</b> · × Siege",
    pactLayer: accord(g, i),
    outputLayer: "Per turn · Gold / Timber / Net stores",
    powerLayer: "Fleet power · B = battery",
    weatherLayer: g.storms?.length ? "Risk per ship" : "Calm seas",
  };
  const locate =
    layer === "weatherLayer" && g.storms?.length
      ? button("nextStorm", "Find storm", "", "Center next storm")
      : layer === "pactLayer"
        ? button("diplomacy", "Diplomacy", "", "Manage treaties")
        : "";
  return `<div class="layerLegend"><button class="mapKey ${layer === "supplyLayer" ? "supplyKey" : ""}" data-act="clearLayer" aria-label="Close map overlay" title="Close map overlay">${entries[layer]}${layer === "supplyLayer" ? "" : " ×"}</button>${locate}</div>`;
}
export function tools(g: Game, i: number) {
  const keys = [
    ["chart", "compass", "Chart", "Captain’s chart", table.active],
    ["sea", "fleet", "Sea", "Sea view", !table.active],
    [
      "supplyLayer",
      "food",
      "Supply",
      "Supply scores at friendly ports",
      table.layer === "supplyLayer",
    ],
    [
      "lanes",
      "routes",
      "Lanes",
      "Trade lanes, escorts and supply assignments",
      table.showLanes,
    ],
    [
      "pactLayer",
      "multi",
      "Pacts",
      "Diplomacy and treaty duration",
      table.layer === "pactLayer",
    ],
    [
      "outputLayer",
      "bars",
      "Output",
      "Production at your ports per turn",
      table.layer === "outputLayer",
    ],
    [
      "powerLayer",
      "sword",
      "Power",
      "Fleet power and coastal batteries",
      table.layer === "powerLayer",
    ],
    [
      "weatherLayer",
      "storm",
      "Storms",
      "Storm tracks and risk per ship",
      table.layer === "weatherLayer",
    ],
  ] as const;
  const label = table.folded ? "Show minimap" : "Fold minimap";
  const modes = keys
    .map(([act, mark, name, title, on], j) => {
      const key = "F" + (j + 1);
      return `<button data-act="${act}" aria-keyshortcuts="${key}" aria-label="${title}" aria-pressed="${on}" title="${title} (${key})">${icon(mark)}<span>${name}</span><kbd>${key}</kbd></button>`;
    })
    .join("");
  return `<section id="controls" class="${table.folded ? "folded" : ""}" aria-label="Map controls">
    <div class="navigator" id="navigator">
      <canvas id="mini" aria-label="Minimap" title="Click to navigate" width="420" height="218"></canvas>
      <div class="zoom">
        ${button("overview", icon("fit"), "plain", "Fit all holdings (O)")}
        ${button("home", icon("target"), "plain", "Center selection")}
        ${button("in", "+", "plain", "Zoom in")}
        ${button("out", "−", "plain", "Zoom out")}
      </div>
    </div>
    ${legend(g, i)}
    <div class="maptools" role="group" aria-label="Views and overlays">${modes}
      <button data-act="foldMap" aria-controls="navigator" aria-expanded="${!table.folded}" aria-label="${label}" title="${label}">${icon(table.folded ? "map" : "close")}</button>
    </div>
  </section>`;
}
export function extent(g: Game, i: number) {
  const places = [...ports(g, i), ...fleet(g, i)].map((v) => v.p);
  if (!places.length) return { x: W * 60, y: H * 43.5, z: 0.1 };
  const xs = places.map((p) => ((p % W) + (Math.floor(p / W) % 2) * 0.5) * 120),
    ys = places.map((p) => Math.floor(p / W) * 87);
  const b = deskBounds(),
    width =
      (table.active ? b.right - b.left : innerWidth) - (table.ledger ? 280 : 0);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
    z: Math.max(
      0.04,
      Math.min(
        1,
        Math.max(260, width - 40) / (Math.max(...xs) - Math.min(...xs) + 530),
        (b.lower - b.upper - 115) / (Math.max(...ys) - Math.min(...ys) + 400),
      ),
    ),
  };
}
