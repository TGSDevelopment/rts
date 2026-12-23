import { shoreSound } from "../audio/audio.js";
import { beachMix } from "../audio/sea.js";
import { shoreArt, shoreIndex, coastRects, sightings } from "./shores.js";
import { incoming, course, nextEye } from "../../game/environment/weather.js";
import { rankSuffix } from "../../game/fleet/refit.js";
import { rank } from "../../game/islands/colony.js";
import {
  table,
  paper,
  deskBounds,
  railHeight,
  insidePaper,
  paperAssets,
  status,
  portMark,
  shipMark,
  lane,
  extent,
  overviewHit,
  overviewLabels,
} from "./table.js";
import { field } from "../../game/combat/waters.js";
import { grounds, ripples } from "./battlefield.js";
import { frameClock, gunnery } from "./gunnery.js";
import { firingRange, hullLength } from "../../game/combat/tactics.js";
import { drawCourse, drawMark, layerMark } from "./layers.js";
import {
  W,
  weatherAt,
  dist as hexDistance,
  H,
  cell,
  col,
  row,
  paths,
  near,
  at,
  land,
  factions,
  maxHull,
  reloadTime,
  type Game,
  type Arena,
  type Fleet,
  type Kind,
  type Port,
} from "../../game/core/world.js";
import { view, helm, fit, pick } from "./helm.js";
export const canvas = document.querySelector("canvas")!;
let ctx = canvas.getContext("2d", { alpha: false })!;
const TAU = Math.PI * 2;
function img(src: string) {
  const a = new Image();
  a.src = "images/" + src + ".png";
  return a;
}
const shores = shoreArt(),
  islands = img("coasts"),
  ships = img("overhead"),
  water = img("ocean");
const surf = document.createElement("canvas");
const foam = document.createElement("canvas");
export const assets = Promise.all([
  paperAssets,
  islands.decode(),
  shores.decode(),
  ships.decode(),
  water.decode(),
  document.fonts.load("500 14px Inter"),
]).then(() => {
  for (const [sprite, source] of [
    [surf, islands],
    [foam, shores],
  ] as const) {
    sprite.width = source.width;
    sprite.height = source.height;
    const c = sprite.getContext("2d")!;
    c.drawImage(source, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#adf5eb";
    c.fillRect(0, 0, sprite.width, sprite.height);
  }
});
const landRects = [
  [0, 140, 630, 424],
  [633, 145, 621, 383],
  [0, 798, 627, 260],
  [630, 730, 624, 332],
];
export const camera = { x: 0, y: 0, zoom: 1 };
let w = 0,
  h = 0,
  dpr = 1;
const dx = 120,
  dy = 87;
const world = (p: number) => ({
  x: (col(p) + (row(p) % 2) * 0.5) * dx,
  y: row(p) * dy,
});
const ox = () => w / 2 - (table.ledger && w > 830 ? 145 : 0);
const oy = () => h * 0.5 + (table.active ? railHeight() / 2 : 0);
export function overview(g: Game, i: number) {
  const b = extent(g, i);
  camera.x = b.x;
  camera.y = b.y;
  camera.zoom = b.z;
}
/** @public Browser tests call this from the page to read camera state. */
export function screen(p: number) {
  const a = world(p);
  return {
    x: (a.x - camera.x) * camera.zoom + ox(),
    y: (a.y - camera.y) * camera.zoom + oy(),
  };
}
export function focus(p: number) {
  Object.assign(camera, world(p));
  if (camera.zoom < 0.55) camera.zoom = 0.85;
}
export function focusStorm(g: Game, p: number) {
  focus(p);
  const b = g.storms?.find((v) => v.p === p);
  if (!b) return;
  const next = world(nextEye(g, b) ?? p);
  const radius = b.radius + 1;
  const width = radius * 2 * dx + Math.abs(camera.x - next.x);
  const height = radius * 2 * dy + Math.abs(camera.y - next.y);
  const available = Math.max(200, h - 260);
  camera.zoom = Math.max(
    table.active ? 0.18 : 0.32,
    Math.min((w * 0.78) / width, available / height),
  );
  camera.x = (camera.x + next.x) / 2;
  camera.y = (camera.y + next.y) / 2;
}
export function pan(x: number, y: number) {
  camera.x = Math.max(0, Math.min((W - 1) * dx, camera.x - x / camera.zoom));
  camera.y = Math.max(0, Math.min((H - 1) * dy, camera.y - y / camera.zoom));
}
export function zoom(f: number, x = ox(), y = oy()) {
  const z = camera.zoom;
  camera.zoom = Math.max(table.active ? 0.04 : 0.32, Math.min(1.85, z * f));
  pan((x - ox()) * (1 - camera.zoom / z), (y - oy()) * (1 - camera.zoom / z));
}
function resize() {
  const initial = !w;
  w = innerWidth;
  h = innerHeight;
  dpr = Math.min(
    devicePixelRatio,
    1.5,
    Math.max(1, Math.sqrt(2700000 / (w * h))),
  );
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (initial)
    camera.zoom = Math.max(0.55, Math.min(1.15, w / 1540, (h - 120) / 875));
}
resize();
window.addEventListener("resize", resize);
export function locate(x: number, y: number, g: Game) {
  if (table.active && !insidePaper(x, y)) return -1;
  if (table.active && camera.zoom < 0.41) {
    const p = overviewHit(x, y);
    if (p !== undefined) return p;
  }
  for (const s of g.ships) {
    const a = position(s, performance.now() / 1000);
    if (
      Math.abs(x - a.x) < Math.max(6, 53 * camera.zoom) &&
      y > a.y - Math.max(6, (table.active ? 44 : 72) * camera.zoom) &&
      y < a.y + Math.max(6, (table.active ? 48 : 42) * camera.zoom)
    )
      return s.p;
  }
  const z = camera.zoom,
    mx = ((x - ox()) / z + camera.x) / dx,
    my = ((y - oy()) / z + camera.y) / dy;
  let p = -1,
    d = 0.34;
  for (
    let j = Math.max(0, Math.floor(my));
    j <= Math.min(H - 1, Math.ceil(my));
    j++
  ) {
    const i = Math.round(mx - (j % 2) * 0.5),
      v = (i + (j % 2) * 0.5 - mx) ** 2 + 0.75 * (j - my) ** 2;
    if (i >= 0 && i < W && v < d) {
      d = v;
      p = cell(i, j);
    }
  }
  if (p >= 0 && !land(g, p) && !at(g, p)) {
    for (const o of g.ports)
      if (o.level === 2) {
        const a = screen(o.p);
        if (
          ((a.x - x) / (98 * z)) ** 2 + ((a.y - 24 * z - y) / (75 * z)) ** 2 <
            1 &&
          my < row(o.p) + 0.5
        )
          return o.p;
      }
  }
  return p;
}
function circle(
  x: number,
  y: number,
  r: number,
  color: string,
  line?: string,
  lw = 1,
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}
function text(
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  face = "Inter",
) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = (face === "Inter" ? "500 " : "700 ") + size + "px " + face;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function hex(x: number, y: number, z: number) {
  ctx.moveTo(x, y - 58 * z);
  ctx.lineTo(x + 60 * z, y - 29 * z);
  ctx.lineTo(x + 60 * z, y + 29 * z);
  ctx.lineTo(x, y + 58 * z);
  ctx.lineTo(x - 60 * z, y + 29 * z);
  ctx.lineTo(x - 60 * z, y - 29 * z);
  ctx.closePath();
}

type Motion = {
  queue: number[];
  start: number;
  angle: number;
  turnFrom: number;
};
const motion = new Map<number, Motion>();
const pace = 0.36;
export function sail(old: Game | undefined, g: Game | undefined) {
  if (!old || !g) {
    motion.clear();
    return;
  }
  for (const id of motion.keys())
    if (!g.ships.some((v) => v.id === id)) motion.delete(id);
  const now = performance.now() / 1000;
  for (const v of g.ships) {
    const prev = old.ships.find((u) => u.id === v.id);
    if (!prev || v.steps <= prev.steps) continue;
    if (v.steps - prev.steps > v.trail.length) {
      motion.delete(v.id);
      continue;
    }
    const m = motion.get(v.id) ?? {
      queue: [prev.p],
      start: now,
      angle: v.owner % 2 ? 2.67 : -0.48,
      turnFrom: 0,
    };
    if (m.queue.length === 1) {
      m.turnFrom = m.angle;
      m.start = now + 0.16;
    }
    m.queue.push(...v.trail.slice(prev.steps - v.steps));
    motion.set(v.id, m);
  }
}
export function underway(id: number) {
  return (motion.get(id)?.queue.length ?? 0) > 1;
}
function position(s: Fleet, t: number) {
  const m = motion.get(s.id);
  const rest = () => ({
    ...screen(s.p),
    angle: m?.angle ?? (s.owner % 2 ? 2.67 : -0.48),
    moving: false,
  });
  if (!m) return rest();
  while (m.queue.length > 1 && t - m.start >= pace) {
    m.start += pace;
    m.queue.shift();
  }
  if (m.queue.length < 2) return rest();
  const a = screen(m.queue[0]),
    b = screen(m.queue[1]);
  const d = Math.max(0, (t - m.start) / pace);
  const f = d - 0.08 * Math.sin(TAU * d);
  m.angle = Math.atan2(b.y - a.y, b.x - a.x);
  if (t < m.start) {
    const turn = m.angle - m.turnFrom;
    m.angle =
      m.turnFrom +
      Math.atan2(Math.sin(turn), Math.cos(turn)) *
        Math.max(0, 1 - (m.start - t) / 0.16);
  }
  if (m.queue.length > 2 && f > 0.7) {
    const c = screen(m.queue[2]),
      da = Math.atan2(c.y - b.y, c.x - b.x) - m.angle;
    m.angle += (Math.atan2(Math.sin(da), Math.cos(da)) * (f - 0.7)) / 0.3;
  }
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    angle: m.angle,
    moving: true,
  };
}
let pattern: CanvasPattern | undefined;
let battleKey = "";
function sea(_t: number, battle = false) {
  const z = battle ? view.scale * 1.3 : Math.max(0.5, camera.zoom);
  const center = battle ? view : camera;
  ctx.save();
  ctx.translate(w / 2 - center.x * z, h / 2 - center.y * z);
  ctx.scale(z, z);
  pattern ??= ctx.createPattern(water, "repeat")!;
  ctx.fillStyle = pattern;
  ctx.fillRect(center.x - w / z, center.y - h / z, (2 * w) / z, (2 * h) / z);
  ctx.globalAlpha = 0.11;
  ctx.fillStyle = "#87afb3";
  ctx.fillRect(center.x - w / z, center.y - h / z, (2 * w) / z, (2 * h) / z);
  ctx.restore();
  const sheen = ctx.createLinearGradient(0, 0, w * 0.7, h);
  sheen.addColorStop(0, "#76a59136");
  sheen.addColorStop(0.65, "#00677b26");
  sheen.addColorStop(1, "#030f2480");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
}
function boat(
  kind: Kind,
  x: number,
  y: number,
  length: number,
  angle: number,
  t: number,
  speed: number,
  color: string,
) {
  const k =
    kind === "scout"
      ? 2
      : kind === "brig"
        ? 0
        : kind === "frigate" || kind === "line"
          ? 1
          : 3;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.scale(length / 100, length / 100);
  ctx.lineWidth = 1.4;
  for (let j = 0; j < 30; j++) {
    const p = (j * 0.379 + t * (speed ? 0.86 : 0.19)) % 1;
    const sy = -24 + p * (speed ? 165 : 82),
      sx =
        (j % 2 ? 1 : -1) * (10 + p * (speed ? 26 : 10) + Math.sin(j * 4) * 3);
    ctx.strokeStyle = "rgba(225,252,244," + (1 - p) * 0.6 + ")";
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx * 0.89, sy - 11);
    ctx.stroke();
  }
  if (speed) {
    for (let j = 0; j < 40; j++) {
      const p = (j * 0.618 + t * 1.3) % 1;
      circle(
        Math.sin(j * 8) * (7 + 13 * p),
        38 + 98 * p,
        (1 - p) * 3.6,
        "rgba(217,250,249," + 0.56 * (1 - p) + ")",
      );
    }
  }
  ctx.shadowColor = "#000d";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 4;
  ctx.drawImage(
    ships,
    (k % 2) * 627,
    k >= 2 ? 624 : 0,
    627,
    622,
    -50,
    -50,
    100,
    100,
  );
  ctx.shadowBlur = ctx.shadowOffsetY = 0;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 35);
  ctx.lineTo(-5, 56);
  ctx.lineTo(0, 51);
  ctx.lineTo(5 + Math.sin(t * 6), 57);
  ctx.lineTo(4, 35);
  ctx.fill();
  ctx.restore();
}
function island(o: Port, t: number) {
  const { x, y } = screen(o.p),
    z = camera.zoom,
    base = o.level === 2;
  const art = base ? 0 : o.level ? 3 : o.art;
  const index = shoreIndex(o);
  const size =
    (base ? 232 : o.level ? 168 : index >= 0 ? 161 : art === 1 ? 178 : 138) * z;
  const flip = !o.level && o.p % 2 === 1;
  const phase = t + o.p;
  ctx.save();
  ctx.translate(x, y - size * 0.08);
  ctx.scale(flip ? -size : size, size);
  // Coastal breakers follow the sprite silhouette. Offset passes roll in towards shore.
  const r = index >= 0 ? coastRects[index] : landRects[art],
    rh = r[3] / r[2];
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const halo = ctx.createRadialGradient(0, 0, 0.15, 0, 0, 0.9);
  halo.addColorStop(0, "#48998292");
  halo.addColorStop(0.55, "#378f7855");
  halo.addColorStop(1, "#0a877900");
  ctx.scale(1, 0.72);
  ctx.fillStyle = halo;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  for (let j = 0; j < 3; j++) {
    const q = (phase * 0.32 + j / 3) % 1;
    ctx.globalAlpha = (1 - q) * 0.51;
    const w = 1.009 + q * 0.097;
    ctx.drawImage(
      index >= 0 ? foam : surf,
      ...(r as [number, number, number, number]),
      -w / 2,
      (-rh * w) / 2,
      w,
      rh * w,
    );
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(
    index >= 0 ? shores : islands,
    ...(r as [number, number, number, number]),
    -0.5,
    -rh / 2,
    1,
    rh,
  );
  if (o.level) {
    const sx = base ? -0.175 : -0.12,
      sy = base ? -0.11 : -0.07;
    for (let j = 0; j < 13; j++) {
      const k = (phase * 0.19 + j * 0.137) % 1;
      circle(
        sx + k * 0.18,
        sy - k * 0.24,
        0.012 + 0.038 * k,
        "rgba(220,214,194," + (1 - k) * 0.22 + ")",
      );
    }
    if (base) {
      const l = 0.45 + 0.55 * Math.cos(phase * 2.1);
      circle(0.13, 0.091, 0.012, "rgba(255,224,154," + Math.max(0.13, l) + ")");
    }
  } else if (index < 0 && art === 1) {
    for (let j = 0; j < 9; j++) {
      const k = (phase * 0.98 + j * 0.31) % 1;
      circle(0.005 + Math.sin(j) * 0.004, 0.04 + k * 0.075, 0.004, "#e6f5ffab");
    }
  }
  if (art !== 2 && z > 0.53)
    for (let j = 0; j < 3; j++) {
      const a = phase * 0.44 + j * 0.63;
      const bx = Math.sin(a) * 0.33,
        by = -0.25 + Math.cos(a) * 0.1;
      const bend = 0.009 * Math.sin(phase * 5 + j);
      ctx.beginPath();
      ctx.moveTo(bx - 0.018, by + bend);
      ctx.quadraticCurveTo(bx - 0.009, by - 0.01, bx, by);
      ctx.quadraticCurveTo(bx + 0.01, by - 0.01, bx + 0.018, by + bend);
      ctx.lineWidth = 0.004;
      ctx.strokeStyle = "#fcfcf9e3";
      ctx.stroke();
    }
  ctx.restore();
  if (z < 0.55 && o.level === 0) return;
  const labelY = y - size * (rh * 0.5 + 0.115);
  ctx.save();
  ctx.shadowColor = "#021722";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  if (o.level) {
    const color = factions[o.owner].color;
    text(o.name, x, labelY, Math.max(14, 18 * z), "#f7ead1", "Georgia");
    text(
      (base ? "NAVAL BASE" : "OUTPOST") + "   ◆  LV " + rank(o),
      x,
      labelY - 19,
      11,
      color,
    );
  } else
    text(
      o.name,
      x,
      y + size * (rh * 0.5 + 0.025),
      Math.max(12, 14 * z),
      "#dae1d5",
      "Georgia",
    );
  ctx.restore();
}
function squadron(g: Game, v: Fleet, active: boolean, t: number) {
  const at = position(v, t);
  const { angle, moving } = at;
  let { x, y } = at;
  const z = camera.zoom;
  const dock = g.ports.find(
    (o) =>
      o.level === 2 &&
      Math.abs(row(o.p) - row(v.p)) <= 1 &&
      Math.abs(col(o.p) - col(v.p)) <= 1,
  );
  if (dock) {
    const a = screen(dock.p);
    const d = Math.hypot(x - a.x, y - a.y) / z;
    if (d < 154) {
      x += (x - a.x) * 0.006 * (154 - d);
      y += (y - a.y) * 0.004 * (154 - d);
    }
  }
  const color = factions[v.owner].color;
  const n = v.members.length;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  if (active) {
    ctx.beginPath();
    hex(0, 0, 0.98);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#f5d49b";
    ctx.stroke();
    ctx.fillStyle = "#fbeabe12";
    ctx.fill();
  }
  for (const [j, h] of v.members.entries()) {
    const flank = j % 2 ? 1 : -1;
    const depth = Math.ceil(j / 2);
    const f = n === 1 ? 0 : 14 - depth * 22;
    const across = flank * depth * (n > 3 ? 19 : 28);
    const length =
      (h.kind === "line"
        ? 87
        : h.kind === "frigate"
          ? 74
          : h.kind === "scout"
            ? 55
            : 67) * (n > 3 ? 0.67 : n > 1 ? 0.86 : 1);
    boat(
      h.kind,
      Math.cos(angle) * f - Math.sin(angle) * across,
      Math.sin(angle) * f + Math.cos(angle) * across,
      length,
      angle + 0.024 * Math.sin(t + j),
      t,
      moving ? 1 : 0,
      color,
    );
  }
  if (z > 0.5 && !moving) {
    const label = v.name + rankSuffix(v);
    const y = -58,
      sz = 12 / Math.min(z, 1);
    ctx.font = "500 " + sz + "px Inter";
    const width = ctx.measureText(label).width + 34;
    ctx.fillStyle = "#0a191de6";
    ctx.fillRect(-width / 2, y - 11, width, 22);
    ctx.fillStyle = color;
    ctx.fillRect(-width / 2, y - 11, 3, 22);
    text(String(n), -width / 2 + 13, y, sz, color);
    text(label, 9, y, sz, "#f2f0e3");
  } else if (z < 0.5) circle(0, 0, 8, color);
  ctx.restore();
}
const backdrop = document.createElement("canvas");
let cachedGame: Game | undefined,
  cacheKey = "",
  frameKey = "",
  lastFrame = 0,
  range = new Map<number, number[]>();
let lastMini: HTMLCanvasElement | undefined,
  miniKey = "",
  miniGame: Game | undefined;
function paperClip() {
  const b = deskBounds();
  ctx.beginPath();
  ctx.rect(b.left, b.upper, b.right - b.left, b.lower - b.upper);
  ctx.clip();
}
function background(g: Game, i: number, selection: number, t: number) {
  const chart = table.active,
    z = camera.zoom;
  if (chart) paper(ctx);
  else sea(t);
  const s = at(g, selection);
  range =
    s?.owner === i &&
    !g.players[i].done &&
    !g.duel &&
    !g.paused &&
    !underway(s.id)
      ? paths(g, s)
      : new Map();
  if (s) range.delete(s.p);
  const active = new Path2D(),
    dim = new Path2D(),
    fog = new Path2D(),
    grid = new Path2D();
  const advancing = new Path2D();
  const weather = (g.storms ?? []).map((b) => ({
    b,
    area: new Path2D(),
    outline: new Path2D(),
    tiles: [] as number[],
  }));
  const corners = [
    [0, -58],
    [60, -29],
    [60, 29],
    [0, 58],
    [-60, 29],
    [-60, -29],
  ];
  function tile(shape: Path2D, x: number, y: number) {
    for (let j = 0; j < 6; j++) {
      const [a, b] = corners[j];
      if (j === 0) shape.moveTo(x + a * z, y + b * z);
      else shape.lineTo(x + a * z, y + b * z);
    }
    shape.closePath();
  }
  for (
    let j = Math.max(0, Math.floor((camera.y - oy() / z) / dy) - 1);
    j < Math.min(H, (camera.y + (h - oy()) / z) / dy + 1);
    j++
  )
    for (
      let k = Math.max(0, Math.floor((camera.x - ox() / z) / dx) - 1);
      k < Math.min(W, (camera.x + (w - ox()) / z) / dx + 1);
      k++
    ) {
      const p = cell(k, j),
        a = screen(p),
        visible = status(g, p);
      if (z > 0.28 && (visible || !chart)) tile(grid, a.x, a.y);
      if (visible < 2) tile(visible === 0 ? fog : dim, a.x, a.y);
      if (incoming(g, p)) tile(advancing, a.x, a.y);
      const storm = weatherAt(g, p);
      if (storm) {
        const layer = weather.find((v) => v.b === storm)!;
        layer.tiles.push(p);
        tile(layer.area, a.x, a.y);
        if (
          hexDistance(p, storm.p) === storm.radius ||
          !j ||
          !k ||
          j === H - 1 ||
          k === W - 1
        )
          for (let edge = 0; edge < 6; edge++) {
            const [x, y] = corners[edge],
              [ex, ey] = corners[(edge + 1) % 6];
            const next = near(p).find((q) => {
              const at = screen(q);
              return (
                Math.abs(at.x - a.x - (x + ex) * z) < 0.1 &&
                Math.abs(at.y - a.y - (y + ey) * z) < 0.1
              );
            });
            if (next !== undefined && weatherAt(g, next) === storm) continue;
            layer.outline.moveTo(a.x + x * z, a.y + y * z);
            layer.outline.lineTo(a.x + ex * z, a.y + ey * z);
          }
      }
    }
  ctx.fillStyle = chart ? "#54352022" : "#04101be0";
  ctx.fill(fog);
  if (chart) {
    ctx.save();
    ctx.clip(fog);
    ctx.beginPath();
    for (let n = -h; n < w; n += 6) {
      ctx.moveTo(n, h);
      ctx.lineTo(n + h, 0);
    }
    ctx.strokeStyle = "#60371324";
    ctx.lineWidth = 0.75;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = chart ? "#684f3320" : "#1c273b87";
  ctx.fill(dim);
  ctx.strokeStyle = chart ? "#623b202e" : "#bedfee2e";
  ctx.lineWidth = 0.8;
  ctx.stroke(grid);
  ctx.save();
  if (chart) paperClip();
  ctx.fillStyle = chart ? "#bb571c42" : "#f5b24b40";
  ctx.strokeStyle = chart ? "#8c3b09ba" : "#ffce78cb";
  ctx.lineWidth = 1.3;
  ctx.fill(advancing);
  ctx.setLineDash([3, 5]);
  ctx.stroke(advancing);
  ctx.restore();
  for (const { b, area, outline, tiles } of weather) {
    if (!tiles.length) continue;
    const brewing = b.starts > g.turn;
    // Anchor the stamp in nearby open water without covering ships or port labels.
    const bounds = chart
      ? deskBounds()
      : { left: 0, right: w, upper: railHeight(), lower: h };
    const obstacles = [...g.ships, ...g.ports].map((v) => screen(v.p));
    const anchor = tiles
      .sort((a, c) => hexDistance(a, b.p) - hexDistance(c, b.p))
      .find((p) => {
        const { x, y } = screen(p);
        return (
          x > bounds.left + 60 &&
          x < bounds.right - 60 &&
          y > bounds.upper + 30 &&
          y < bounds.lower - 55 &&
          !obstacles.some(
            (v) => Math.abs(v.x - x) < 88 && Math.abs(v.y - y) < 72,
          )
        );
      });
    const ink = chart
      ? brewing
        ? "#80511e"
        : "#273b5d"
      : brewing
        ? "#edc485"
        : "#a3c6ff";
    ctx.save();
    if (chart) paperClip();
    ctx.fillStyle = brewing ? "#d1873626" : "#283e7259";
    ctx.fill(area);
    ctx.strokeStyle = ink;
    ctx.lineWidth = brewing ? 1.5 : 2;
    if (brewing) ctx.setLineDash([6, 4]);
    ctx.stroke(outline);
    ctx.setLineDash([]);
    ctx.save();
    ctx.clip(area);
    ctx.globalAlpha = brewing ? 0.16 : 0.31;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const step = brewing ? 27 : 16;
    for (let j = 0; j < h; j += step)
      for (let k = (j * 7) % step; k < w + step; k += step) {
        ctx.moveTo(k, j);
        ctx.lineTo(k - 4, j + 7);
      }
    ctx.stroke();
    ctx.restore();
    const { x, y } = screen(anchor ?? b.p);
    ctx.translate(x, y);
    ctx.scale(Math.max(0.38, Math.min(z, 1)), Math.max(0.38, Math.min(z, 1)));
    ctx.fillStyle = ink;
    for (let n = 0; n < 3; n++) {
      ctx.beginPath();
      ctx.moveTo(3, 3);
      ctx.bezierCurveTo(25, 2, 19, -23, -5, -27);
      ctx.bezierCurveTo(12, -18, 12, -5, 3, 3);
      ctx.fill();
      ctx.rotate(TAU / 3);
    }
    if (z >= 0.18 && anchor !== undefined) {
      ctx.translate(0, 30);
      const fontScale = 1 / Math.max(0.38, Math.min(z, 1));
      ctx.scale(fontScale, fontScale);
      ctx.fillRect(-67, 0, 134, 31);
      text(
        (brewing ? "BREWING" : "STORM") + " · T" + b.starts + "–" + b.ends,
        0,
        8,
        10,
        chart ? "#fff1ce" : "#142139",
      );
      text(course(g, b), 0, 23, 10, chart ? "#fff1ce" : "#142139");
    }
    ctx.restore();
  }
  if (table.layer === "weatherLayer")
    for (const { b } of weather) drawCourse(ctx, b, g.turn, screen);
  if (z > 0.3)
    for (const [p] of range) {
      const a = screen(p);
      tile(active, a.x, a.y);
      circle(a.x, a.y, 2 * z, chart ? "#14534ea0" : "#d0f3da9c");
    }
  ctx.fillStyle = chart ? "#32665a1a" : "#71dfde10";
  ctx.fill(active);
  if (s && range.size && z > 0.3) {
    ctx.beginPath();
    for (const p of [s.p, ...range.keys()]) {
      const a = screen(p);
      for (let j = 0; j < 6; j++) {
        const [x, y] = corners[j],
          [ex, ey] = corners[(j + 1) % 6];
        const q = near(p).find((k) => {
          const b = screen(k);
          return (
            Math.abs(b.x - a.x - (x + ex) * z) < 1 &&
            Math.abs(b.y - a.y - (y + ey) * z) < 1
          );
        });
        if (
          q === s.p ||
          range.has(q!) ||
          (q !== undefined && (land(g, q) || at(g, q)))
        )
          continue;
        ctx.moveTo(a.x + x * z, a.y + y * z);
        ctx.lineTo(a.x + ex * z, a.y + ey * z);
      }
    }
    ctx.strokeStyle = chart ? "#1b615e95" : "#98d8c370";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  if (table.showLanes)
    for (const v of g.ships) {
      if (!v.route && !v.escort && !v.shuttle) continue;
      const destination =
        v.shuttle?.leg === "load"
          ? v.shuttle.harbor
          : g.ships.find((u) => u.id === (v.shuttle?.target ?? v.escort))?.p;
      const points = v.route ? lane(g, v) : [v.p, destination ?? v.p];
      ctx.beginPath();
      for (const p of points) {
        const a = screen(p);
        ctx.lineTo(a.x, a.y);
      }
      ctx.lineWidth = v.route ? 2.5 : 2;
      ctx.strokeStyle = chart ? (v.route ? "#983311" : "#185357") : "#ffdd88";
      if (v.shuttle) ctx.strokeStyle = chart ? "#214580" : "#87dbf6";
      ctx.setLineDash(v.route ? [8, 5] : v.shuttle ? [7, 3, 2, 3] : [2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  if (chart)
    for (const o of g.ports) {
      const a = screen(o.p);
      if (a.x > -160 && a.x < w + 160 && a.y > -130 && a.y < h + 130)
        portMark(ctx, o, a, z, i);
    }
}
function coastalSound(g: Game) {
  if (camera.zoom <= 0.85) return shoreSound(0);
  let closest = Infinity;
  for (const port of g.ports) {
    const pos = world(port.p);
    closest = Math.min(closest, Math.hypot(camera.x - pos.x, camera.y - pos.y));
  }
  shoreSound(beachMix(camera.zoom, closest));
}
export function draw(
  g: Game,
  i: number,
  selection: number,
  hover: number,
  t: number,
) {
  if (g.duel?.live) {
    frameKey = "";
    cacheKey = "";
    battle(g.duel.live, t);
    return;
  }
  battleKey = "";
  const chart = table.active,
    z = camera.zoom;
  const moving = [...motion.values()].some((m) => m.queue.length > 1);
  const key = [
    w,
    h,
    camera.x,
    camera.y,
    z,
    selection,
    chart,
    table.ledger,
    table.showLanes,
    table.layer,
    underway(selection < 0 ? -1 : (at(g, selection)?.id ?? -1)),
  ].join();
  const dirty = cachedGame !== g || cacheKey !== key;
  if (
    !dirty &&
    frameKey === key + ":" + hover &&
    !moving &&
    (chart || t - lastFrame < 1 / 24)
  )
    return;
  lastFrame = t;
  frameKey = key + ":" + hover;
  if (dirty) {
    coastalSound(g);
    cachedGame = g;
    cacheKey = key;
    if (backdrop.width !== canvas.width || backdrop.height !== canvas.height) {
      backdrop.width = canvas.width;
      backdrop.height = canvas.height;
    }
    const target = ctx;
    ctx = backdrop.getContext("2d", { alpha: false })!;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    background(g, i, selection, t);
    ctx.restore();
    ctx = target;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.restore();
  ctx.save();
  if (chart) paperClip();
  const selected = at(g, selection);
  if (hover >= 0 && z > 0.25) {
    const a = screen(hover);
    ctx.beginPath();
    hex(a.x, a.y, z);
    ctx.strokeStyle = chart ? "#644419" : "#ffe7a6";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (range.has(hover)) {
      ctx.fillStyle = chart ? "#14696138" : "#a5eddc38";
      ctx.fill();
    }
  }
  if (!chart)
    for (const o of g.ports) {
      const a = screen(o.p);
      if (a.x < -260 || a.x > w + 260 || a.y < -240 || a.y > h + 240) continue;
      ctx.globalAlpha = o.seen ? 0.48 : 1;
      island(o, t);
      ctx.globalAlpha = 1;
    }
  sightings(ctx, g, screen, z, chart ? -1 : t);
  for (const v of g.ships) {
    const p = position(v, t);
    if (p.x < -120 || p.x > w + 120 || p.y < -120 || p.y > h + 120) continue;
    if (chart) {
      if (selected === v && z > 0.3) {
        ctx.beginPath();
        hex(p.x, p.y, z);
        ctx.fillStyle = "#ffedb265";
        ctx.fill();
        ctx.strokeStyle = "#204e49";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      shipMark(ctx, v, p, z, i, v === selected, p.moving);
    } else squadron(g, v, v === selected, t);
    if (!p.moving)
      drawMark(
        ctx,
        layerMark(table.layer, g, i, v),
        { x: p.x, y: p.y + (chart ? 8 : 20) * z },
        chart && z < 0.41,
      );
  }
  if (chart && z < 0.41 && !moving) overviewLabels(ctx, g, i, screen);
  for (const o of g.ports) {
    if (!o.siege) continue;
    const { x, y } = screen(o.p);
    const banner = "Siege " + o.siege.progress + "/" + o.siege.goal;
    ctx.fillStyle = "#732e21";
    ctx.fillRect(x - 32, y - 9, 64, 18);
    text(banner, x, y, 11, "#fff2d8");
  }
  if (table.layer)
    for (const o of g.ports) {
      const p = screen(o.p);
      if (o.siege) p.y += 24;
      drawMark(ctx, layerMark(table.layer, g, i, o), p, chart && z < 0.41);
    }
  if (selected && range.has(hover)) {
    ctx.beginPath();
    const a = screen(selected.p);
    ctx.moveTo(a.x, a.y);
    for (const p of range.get(hover)!) {
      const b = screen(p);
      ctx.lineTo(b.x, b.y);
    }
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = chart ? "#70401a" : "#ffe593";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
export function mini(el: HTMLCanvasElement, g: Game, i: number) {
  if (table.folded) return;
  const nextKey = [
    camera.x,
    camera.y,
    camera.zoom,
    w,
    h,
    table.active,
    table.ledger,
    table.layer,
  ].join();
  if (lastMini === el && miniKey === nextKey && g === miniGame) return;
  lastMini = el;
  miniKey = nextKey;
  miniGame = g;
  const c = el.getContext("2d")!,
    sx = el.width / (W * dx),
    sy = el.height / (H * dy);
  miniBackdrop(c, g, sx, sy);
  if (table.layer === "weatherLayer")
    for (const storm of g.storms ?? [])
      drawCourse(
        c,
        storm,
        g.turn,
        (p) => {
          const a = world(p);
          return { x: a.x * sx, y: a.y * sy };
        },
        true,
      );
  miniMarkers(c, g, i, sx, sy);
  const b = deskBounds();
  const left = table.active ? b.left : 0;
  const top = table.active ? b.upper : b.top;
  const right = Math.min(
    table.active ? b.right : w,
    table.ledger ? w - 292 : w,
  );
  const bottom = table.active ? b.lower : h;
  c.strokeStyle = "#fff1ce";
  c.lineWidth = 2;
  c.strokeRect(
    (camera.x + (left - ox()) / camera.zoom) * sx,
    (camera.y + (top - oy()) / camera.zoom) * sy,
    ((right - left) * sx) / camera.zoom,
    ((bottom - top) * sy) / camera.zoom,
  );
}
function miniBackdrop(
  c: CanvasRenderingContext2D,
  g: Game,
  sx: number,
  sy: number,
) {
  const el = c.canvas;
  c.fillStyle = table.active ? "#38261b" : "#061317";
  c.fillRect(0, 0, el.width, el.height);
  // Faint chart divisions make long jumps easier to judge in unmapped water.
  c.strokeStyle = table.active ? "#e1b36726" : "#93c6c629";
  c.lineWidth = 1;
  c.beginPath();
  for (let n = 1; n < 8; n++) {
    const x = (n * el.width) / 8;
    c.moveTo(x, 0);
    c.lineTo(x, el.height);
    if (n < 4) {
      const y = (n * el.height) / 4;
      c.moveTo(0, y);
      c.lineTo(el.width, y);
    }
  }
  c.stroke();
  for (const t of [g.sight?.known, g.sight?.clear]) {
    const clear = t === g.sight?.clear;
    c.fillStyle = table.active
      ? clear
        ? "#aa8150"
        : "#705238"
      : clear
        ? "#205361"
        : "#142f3a";
    for (const p of t ?? []) {
      const a = world(p);
      c.fillRect(a.x * sx - 3, a.y * sy - 3, 6, 6);
    }
  }
  for (const b of g.storms ?? []) {
    const { x, y } = world(b.p);
    c.fillStyle = b.starts > g.turn ? "#ffc05477" : "#8facff99";
    c.beginPath();
    c.ellipse(
      x * sx,
      y * sy,
      b.radius * dx * sx,
      b.radius * dy * sy,
      0,
      0,
      TAU,
    );
    c.fill();
  }
}
function miniMarkers(
  c: CanvasRenderingContext2D,
  g: Game,
  i: number,
  sx: number,
  sy: number,
) {
  for (const o of g.ports) {
    const { x, y } = world(o.p);
    c.fillStyle =
      layerMark(table.layer, g, i, o)?.color ??
      (o.p === g.discovery?.p
        ? "#ffe182"
        : o.level
          ? factions[o.owner].color
          : "#708980");
    c.beginPath();
    c.ellipse(
      x * sx,
      y * sy,
      o.level ? 5 : 3.7,
      o.level ? 4 : 2.6,
      o.p,
      0,
      TAU,
    );
    c.fill();
  }
  for (const v of g.ships) {
    const { x, y } = world(v.p);
    c.fillStyle =
      layerMark(table.layer, g, i, v)?.color ??
      (v.owner === i ? "#fcdfa6" : "#ff795e");
    c.fillRect(x * sx - 2, y * sy - 2, 4, 4);
  }
}
export function miniPan(el: HTMLCanvasElement, x: number, y: number) {
  const b = el.getBoundingClientRect();
  camera.x = ((x - b.left) / b.width) * W * dx;
  camera.y = ((y - b.top) / b.height) * H * dy;
  pan(0, 0);
}

const frameAge = frameClock();
let poses: { x: number; y: number; heading: number }[] = [],
  last = 0;
export function battle(b: Arena, t: number) {
  fit();
  const age = frameAge(b.time, t);
  const key = [
    view.scale,
    view.x,
    view.y,
    view.frameY,
    w,
    h,
    JSON.stringify(b.banks),
  ].join();
  if (key !== battleKey) {
    battleKey = key;
    if (backdrop.width !== canvas.width || backdrop.height !== canvas.height) {
      backdrop.width = canvas.width;
      backdrop.height = canvas.height;
    }
    const main = ctx;
    ctx = backdrop.getContext("2d", { alpha: false })!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sea(t, true);
    ctx.save();
    ctx.translate(w / 2, view.frameY);
    ctx.scale(view.scale, view.scale);
    ctx.translate(-view.x, -view.y);
    grounds(ctx, b);
    ctx.restore();
    ctx = main;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(w / 2, view.frameY);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-view.x, -view.y);
  ctx.beginPath();
  ctx.rect(-5000, -5000, 12000, 12000);
  ctx.rect(
    field.left,
    field.top,
    field.right - field.left,
    field.bottom - field.top,
  );
  ctx.fillStyle = "#09131875";
  ctx.fill("evenodd");
  ctx.strokeStyle = "#dcc49a6b";
  ctx.lineWidth = 1;
  ctx.strokeRect(
    field.left,
    field.top,
    field.right - field.left,
    field.bottom - field.top,
  );
  for (const bank of b.banks ?? []) ripples(ctx, bank, t);
  const mix = Math.min(1, (t - last) * 14);
  last = t;
  if (b.time > 149.9 || b.units.length !== poses.length || mix === 1)
    poses = b.units.map((u) => ({ x: u.x, y: u.y, heading: u.heading }));
  const on = helm.mouse ? pick(b, helm.mouse) : -1;
  for (const [n, u] of b.units.entries()) {
    if (!u.hp) {
      const q = ((u.sankAt ?? 0) - b.time) / 3;
      if (q >= 0 && q < 1) {
        ctx.globalAlpha = 1 - q;
        boat(u.kind, u.x, u.y, 78, u.heading + q * 0.8, t, 0, "#997553");
        circle(u.x, u.y, 20 + q * 60, "#d0ede332", "#d0ede3a6", 1.7);
        ctx.globalAlpha = 1;
      }
      continue;
    }
    const color =
      u.side === (helm.side < 0 ? 0 : helm.side) ? "#82ddce" : "#fa856f";
    const p = poses[n],
      da = u.heading - p.heading;
    p.x += (u.x + u.vx * age - p.x) * mix;
    p.y += (u.y + u.vy * age - p.y) * mix;
    p.heading += Math.atan2(Math.sin(da), Math.cos(da)) * mix;
    const chosen = helm.selected.includes(n);
    if (chosen) {
      const target = b.units[u.target!];
      const route = target ? [target] : u.course;
      ctx.strokeStyle = target ? "#ef836c" : "#e7d8b7";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      for (const marker of route) ctx.lineTo(marker.x, marker.y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const marker of route)
        circle(
          marker.x,
          marker.y,
          target ? 38 : 5,
          "#0000",
          ctx.strokeStyle,
          1.6,
        );
      for (const side of [-1, 1]) {
        const center = p.heading + (side * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.arc(p.x, p.y, firingRange(b, u), center - 0.655, center + 0.655);
        ctx.closePath();
        const loading = side < 0 ? u.portReload : u.reload;
        ctx.fillStyle = u.hold
          ? "#ffffff03"
          : loading
            ? "#dc96610d"
            : u.chain
              ? "#8bc9ff22"
              : "#a7d6c01a";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = u.hold
          ? "#dbc09426"
          : loading
            ? "#efaa7466"
            : "#c6e2cb99";
        ctx.stroke();
      }
    }
    if (chosen || on === n)
      circle(p.x, p.y, 42, "#071f293b", on === n ? "#fff1b7" : color, 1.6);
    boat(
      u.kind,
      p.x,
      p.y,
      hullLength(u),
      p.heading,
      t,
      u.speed > 6 ? 1 : 0,
      color,
    );
    if (u.flagship && u.side === helm.side) {
      ctx.save();
      ctx.translate(p.x, p.y - 53);
      ctx.strokeStyle = "#ffce6a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, 5);
      ctx.lineTo(0, -2);
      ctx.lineTo(9, 5);
      ctx.stroke();
      ctx.restore();
    }
    const y = p.y + 49;
    ctx.fillStyle = "#08191e";
    ctx.fillRect(p.x - 28, y - 1, 56, 8);
    ctx.fillStyle = color;
    ctx.fillRect(p.x - 27, y, (54 * u.hp) / maxHull(u), 4);
    ctx.fillStyle = "#f6d9a0";
    const reload = reloadTime(u);
    ctx.fillRect(
      p.x - 27,
      y + 5,
      25 * Math.max(0, 1 - (u.portReload ?? 0) / reload),
      2,
    );
    ctx.fillRect(p.x + 2, y + 5, 25 * Math.max(0, 1 - u.reload / reload), 2);
    if ((u.rigging ?? 100) < 100) {
      ctx.fillStyle = "#83c8ff";
      ctx.fillRect(p.x - 27, y + 9, (54 * u.rigging!) / 100, 2);
    }
    if (u.hp < maxHull(u) * 0.44)
      for (let j = 0; j < 13; j++) {
        const q = (t * 0.44 + j * 0.33) % 1;
        circle(
          p.x + q * 40,
          p.y - q * 44,
          5 + q * 13,
          "rgba(42,35,34," + 0.5 * (1 - q) + ")",
        );
      }
  }
  gunnery(ctx, b, age);
  if (helm.start && helm.mouse && helm.directing) {
    const { x, y } = helm.start;
    const a = Math.atan2(helm.mouse.y - y, helm.mouse.x - x);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.strokeStyle = "#ffdfa0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(66, 0);
    ctx.lineTo(55, -7);
    ctx.moveTo(66, 0);
    ctx.lineTo(55, 7);
    ctx.stroke();
    ctx.globalAlpha = 0.78;
    const chosen = b.units.filter((_, n) => helm.selected.includes(n));
    chosen.forEach((u, j) => {
      const offset = j - (chosen.length - 1) / 2;
      const fx =
        helm.formation === "column"
          ? offset * 91
          : helm.formation === "wedge"
            ? -Math.abs(offset) * 68
            : 0;
      const fy = helm.formation === "column" ? 0 : offset * 84;
      if (helm.formation !== "preserve")
        boat(u.kind, fx, fy, 68, 0, t, 0, "#eed79f");
    });
    ctx.restore();
  } else if (helm.start && helm.mouse && !helm.panning) {
    const a = helm.start,
      d = helm.mouse;
    ctx.fillStyle = "#adefde25";
    ctx.strokeStyle = "#b3eedc";
    ctx.lineWidth = 1 / view.scale;
    ctx.fillRect(a.x, a.y, d.x - a.x, d.y - a.y);
    ctx.strokeRect(a.x, a.y, d.x - a.x, d.y - a.y);
  }
  ctx.restore();
}
