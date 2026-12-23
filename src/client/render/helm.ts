import {
  type Arena,
  type Pos,
  type Formation,
  maxHull,
} from "../../game/core/world.js";
export const view = { scale: 1, x: 600, y: 360, zoom: 1, frameY: 0 };
export const helm = {
  selected: [] as number[],
  side: -1,
  formation: "line" as Formation,
  start: undefined as Pos | undefined,
  mouse: undefined as Pos | undefined,
  groups: new Map<string, number[]>(),
  panning: false,
  directing: false,
};
export function fit() {
  const bottom = innerWidth < 700 ? 165 : 116;
  view.frameY = (innerHeight - bottom + 60) / 2;
  view.scale =
    Math.max(
      0.12,
      Math.min((innerWidth - 16) / 1200, (innerHeight - 64 - bottom) / 720),
    ) * view.zoom;
}
export function aim(x: number, y: number) {
  return {
    x: view.x + (x - innerWidth / 2) / view.scale,
    y: view.y + (y - view.frameY) / view.scale,
  };
}
export function reset(b: Arena, side: number) {
  helm.side = side;
  helm.groups.clear();
  helm.start = helm.mouse = undefined;
  helm.panning = helm.directing = false;
  helm.formation = "line";
  selectAll(b);
  Object.assign(view, { x: 600, y: 360, zoom: 1 });
  fit();
}
export function navigate(dx: number, dy: number) {
  view.x = Math.min(1200, Math.max(0, view.x - dx / view.scale));
  view.y = Math.min(720, Math.max(0, view.y - dy / view.scale));
}
export function magnify(mult: number, x: number, y: number) {
  const p = aim(x, y);
  view.zoom = Math.min(3, Math.max(1, view.zoom * mult));
  fit();
  const next = aim(x, y);
  navigate((next.x - p.x) * view.scale, (next.y - p.y) * view.scale);
  if (view.zoom === 1) {
    view.x = 600;
    view.y = 360;
  }
}
export function selectAll(b: Arena) {
  helm.selected = b.units.flatMap((u, j) =>
    u.side === helm.side && u.hp > 0 ? [j] : [],
  );
}
export function pick(b: Arena, p: Pos) {
  let best = -1,
    d = Math.max(39, 14 / view.scale);
  b.units.forEach((u, n) => {
    const r = Math.hypot(p.x - u.x, p.y - u.y);
    if (u.hp > 0 && r < d) {
      best = n;
      d = r;
    }
  });
  return best;
}
export function select(n: number, add: boolean) {
  helm.selected = add
    ? helm.selected.includes(n)
      ? helm.selected.filter((v) => v !== n)
      : [...helm.selected, n]
    : [n];
}
export function dragSelect(b: Arena, end: Pos, add: boolean) {
  const start = helm.start!;
  const ids = b.units.flatMap((u, j) =>
    u.side === helm.side &&
    u.hp > 0 &&
    (u.x - start.x) * (u.x - end.x) <= 0 &&
    (u.y - start.y) * (u.y - end.y) <= 0
      ? [j]
      : [],
  );
  helm.selected = add ? [...new Set([...helm.selected, ...ids])] : ids;
}
export function refresh(b: Arena) {
  helm.selected = helm.selected.filter((j) => b.units[j]?.hp > 0);
  const el = (id: string) => document.getElementById(id)!;
  el("timer").textContent =
    Math.floor(b.time / 60) +
    ":" +
    String(Math.floor(b.time % 60)).padStart(2, "0");
  for (const side of [0, 1]) {
    const living = b.units.filter((u) => u.side === side && u.hp > 0);
    const node = el("count" + side),
      hp = living.reduce((n, u) => n + u.hp, 0);
    const score = Math.min(
      100,
      Math.round((100 * hp) / Number(node.dataset.hull)),
    );
    node.textContent =
      living.length + " afloat · " + hp + " HP · " + score + "%";
  }
  if (helm.side < 0) return;
  const group = helm.selected.map((j) => b.units[j]);
  for (const [n, u] of b.units.entries()) {
    if (u.side !== helm.side) continue;
    const node = el("unit" + n) as HTMLButtonElement;
    node.classList.toggle("chosen", helm.selected.includes(n));
    node.disabled = u.hp <= 0;
    node.querySelector("small")!.textContent = u.hp
      ? u.hp +
        " / " +
        maxHull(u) +
        ((u.rigging ?? 100) < 100 ? " · Sail " + u.rigging + "%" : "")
      : "Disabled";
    node.querySelector("i")!.style.width = (100 * u.hp) / maxHull(u) + "%";
  }
  for (const k of ["line", "column", "wedge", "preserve"])
    el(k).classList.toggle("chosen", helm.formation === k);
  for (const k of ["boost", "heal", "stop", "hold", "chain"]) {
    const node = el(k) as HTMLButtonElement;
    node.disabled =
      !group.length ||
      (k === "boost" && group.every((u) => u.boost > 0)) ||
      (k === "heal" &&
        group.every(
          (u) => !u.heal || (u.hp >= maxHull(u) && (u.rigging ?? 100) === 100),
        ));
    if (k === "chain") {
      const chain = !!group.length && group.every((u) => u.chain);
      node.classList.toggle("chosen", chain);
      node.setAttribute("aria-pressed", String(chain));
    }
    if (k === "hold")
      node.textContent =
        group.length && group.every((u) => u.hold)
          ? "Fire at will"
          : "Hold fire";
    if (k === "boost")
      node.textContent =
        node.disabled && group.length
          ? "Sail · " + Math.ceil(Math.min(...group.map((u) => u.boost))) + "s"
          : "Full sail";
  }
}
