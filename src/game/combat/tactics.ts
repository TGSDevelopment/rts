import { battleRepair } from "../fleet/refit.js";
import {
  type Arena,
  type Fighter,
  type Fleet,
  type Order,
  type Player,
  type Pos,
  maxHull,
  emptyService,
  reach,
  reloadTime,
  turnRate,
  volley,
  sailingSpeed,
} from "../core/world.js";

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
const point = (x: number, y: number) => ({
  x: clamp(x, 42, 1158),
  y: clamp(y, 42, 678),
});
const distance = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y);
const diff = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export function deploy(fleets: Fleet[]): Arena {
  const units = fleets.flatMap((s, side) =>
    s.members.map((h, slot) => ({
      kind: h.kind,
      name: h.name,
      captain: h.captain,
      hp: h.hp,
      xp: h.xp,
      tech: h.tech,
      service: emptyService(),
      side,
      slot,
      x: side ? 995 : 205,
      y: 360 + (slot - (s.members.length - 1) / 2) * 116,
      heading: side ? Math.PI : 0,
      speed: 0,
      vx: 0,
      vy: 0,
      hold: false,
      course: [],
      boost: 0,
      reload: 0,
      portReload: 0,
      rigging: 100,
      heal: true,
    })),
  );
  const wind =
    ((Math.random() < 0.5 ? -1 : 1) * Math.PI) / 2 +
    (Math.random() - 0.5) * 0.7;
  return { units, time: 150, wind, fx: [], shots: [] };
}
export function command(b: Arena, side: number, a: Order) {
  const ids = a.units;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 5 ||
    ids.some((n) => !Number.isInteger(n) || b.units[n]?.side !== side)
  )
    throw Error("Select ships in your fleet.");
  const group = b.units.filter((u, n) => ids.includes(n) && u.hp > 0);
  if (!group.length) throw Error("Select a surviving ship.");
  if (a.type === "steer") {
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y))
      throw Error("Invalid destination.");
    const end = point(a.x!, a.y!);
    const origins = group.map((u) => (a.append ? (u.course.at(-1) ?? u) : u));
    const center = origins.reduce(
      (p, u) => ({ x: p.x + u.x / group.length, y: p.y + u.y / group.length }),
      { x: 0, y: 0 },
    );
    if (a.heading !== undefined && !Number.isFinite(a.heading))
      throw Error("Invalid heading.");
    const angle = a.heading ?? Math.atan2(end.y - center.y, end.x - center.x);
    const destinations = origins.map((u, j) => {
      const offset = j - (group.length - 1) / 2;
      const forward =
        a.formation === "column"
          ? offset * 91
          : a.formation === "wedge"
            ? -Math.abs(offset) * 68
            : 0;
      const across = a.formation === "column" ? 0 : offset * 84;
      return a.formation === "preserve"
        ? { x: end.x + u.x - center.x, y: end.y + u.y - center.y }
        : {
            x: end.x + forward * Math.cos(angle) - across * Math.sin(angle),
            y: end.y + forward * Math.sin(angle) + across * Math.cos(angle),
          };
    });
    // Fit the entire line inside the chart before assigning nearest stations.
    const shift = (values: number[], max: number) =>
      Math.max(0, 42 - Math.min(...values)) +
      Math.min(0, max - Math.max(...values));
    const dx = shift(
        destinations.map((p) => p.x),
        1158,
      ),
      dy = shift(
        destinations.map((p) => p.y),
        678,
      );
    for (const [j, u] of group.entries()) {
      const start = origins[j];
      if (a.formation !== "preserve")
        destinations.sort((p, q) => distance(p, start) - distance(q, start));
      const dst = destinations.shift()!;
      if (!a.append) u.course = [];
      if (u.course.length < 12) {
        u.course.push(point(dst.x + dx, dst.y + dy));
        u.face = a.heading;
      }
      delete u.target;
    }
    return;
  }
  if (a.type === "focus") {
    const target = b.units[a.target!];
    if (!target || target.hp <= 0 || target.side === side)
      throw Error("Choose a hostile ship.");
    for (const u of group) {
      u.target = a.target;
      delete u.face;
      u.hold = false;
      u.course = [];
    }
    return;
  }
  if (a.type === "stop") {
    for (const u of group) {
      u.course = [];
      delete u.face;
      delete u.target;
    }
    return;
  }
  if (a.type === "chain") {
    const state = group.some((u) => !u.chain);
    for (const u of group) u.chain = state;
    return;
  }
  if (a.type === "hold") {
    const state = group.some((u) => !u.hold);
    for (const u of group) u.hold = state;
    return;
  }
  if (a.type === "boost") {
    for (const u of group) if (!u.boost) u.boost = 14;
    return;
  }
  if (a.type === "heal") {
    for (const u of group)
      if (u.heal && (u.hp < maxHull(u) || (u.rigging ?? 100) < 100)) {
        u.rigging = 100;
        u.heal = false;
        u.hp = Math.min(maxHull(u), u.hp + battleRepair(u));
      }
    return;
  }
  throw Error("Unknown battle order.");
}

function sail(
  u: Fighter,
  dt: number,
  destination: Pos | undefined,
  face: number | undefined,
  loaded: boolean,
  wind: number,
) {
  const direction = destination
    ? Math.atan2(destination.y - u.y, destination.x - u.x)
    : (face ?? u.heading);
  const delta = diff(direction - u.heading);
  const rig = (u.rigging ?? 100) / 100;
  const steerage = 0.47 + 0.53 * Math.min(1, u.speed / 20);
  const turn = dt * turnRate(u) * steerage * (0.6 + 0.4 * rig);
  u.heading = diff(u.heading + clamp(delta, -turn, turn));
  const speed =
    sailingSpeed(u) *
    (loaded ? 1 : 0.6) *
    (u.boost > 11 ? 1.6 : 1) *
    rig *
    // Running before the wind is quick, beating directly into it is slow.
    (1 +
      0.22 * Math.cos(u.heading - wind) -
      0.48 * Math.max(0, -Math.cos(u.heading - wind)) ** 3);
  const wanted = destination
    ? Math.min(speed, distance(u, destination) * 1.55) *
      Math.max(0, Math.cos(delta))
    : 0;
  u.speed += clamp(wanted - u.speed, -dt * 44, dt * 18);
  u.vx = Math.cos(u.heading) * u.speed;
  u.vy = Math.sin(u.heading) * u.speed;
  Object.assign(u, point(u.x + u.vx * dt, u.y + u.vy * dt));
  if (u.course.length && distance(u, u.course[0]) < 12) u.course.shift();
}
function screened(b: Arena, u: Fighter, target: Fighter) {
  const dx = target.x - u.x,
    dy = target.y - u.y;
  return b.units.some((v) => {
    if (v === u || v.side !== u.side || v.hp <= 0) return false;
    const t = ((v.x - u.x) * dx + (v.y - u.y) * dy) / (dx * dx + dy * dy);
    return (
      t > 0 && t < 1 && Math.hypot(v.x - u.x - t * dx, v.y - u.y - t * dy) < 27
    );
  });
}
export const firingRange = (b: Arena, u: Fighter) =>
  reach(u) * (b.fog ? 0.65 : 1);
function broadside(b: Arena, n: number, target: Fighter) {
  const u = b.units[n],
    range = distance(u, target);
  if (range > firingRange(b, u) || u.hold) return false;
  const bearing = Math.atan2(target.y - u.y, target.x - u.x);
  if (Math.abs(Math.cos(bearing - u.heading)) > 0.61) return false;
  const port = Math.sin(bearing - u.heading) < 0;
  if ((port ? (u.portReload ?? 0) : u.reload) > 0 || screened(b, u, target))
    return false;
  // Fire down the length of the enemy deck for a raking bonus.
  const rake = Math.cos(bearing - target.heading);
  const falloff =
    1 - 0.48 * clamp((range / firingRange(b, u) - 0.62) / 0.38, 0, 1);
  const bonus = (rake > 0.83 ? 2 : rake < -0.83 ? 1.4 : 1) * falloff;
  const duration = 0.26 + range / 360;
  (u.service ??= emptyService()).shots++;
  b.shots.push({
    from: n,
    start: { x: u.x, y: u.y },
    x: target.x + target.vx * duration * 0.88,
    y: target.y + target.vy * duration * 0.88,
    damage: Math.max(1, volley(u, bonus * (u.chain ? 0.35 : 1))),
    chain: u.chain,
    time: duration,
    duration,
  });
  if (port) u.portReload = reloadTime(u);
  else u.reload = reloadTime(u);
  return true;
}
export function simulate(
  b: Arena,
  fleets: Fleet[],
  players: Player[],
  dt: number,
) {
  b.time -= dt;
  const living = b.units.filter((u) => u.hp > 0);
  for (const [n, u] of b.units.entries()) {
    if (u.hp <= 0) continue;
    u.boost = Math.max(0, u.boost - dt);
    u.reload = Math.max(0, u.reload - dt);
    u.portReload = Math.max(0, (u.portReload ?? 0) - dt);
    const enemies = living
      .filter((v) => v.side !== u.side)
      .sort((a, c) => distance(u, a) - distance(u, c));
    if (!enemies.length) continue;
    if (u.target !== undefined && b.units[u.target].hp <= 0) delete u.target;
    const ai = !players[fleets[u.side].owner].human;
    const target = b.units[u.target!] ?? enemies[0];
    const range = distance(u, target),
      bearing = Math.atan2(target.y - u.y, target.x - u.x);
    let dst: Pos | undefined = u.course[0],
      face: number | undefined = u.face;
    if (ai || u.target !== undefined) {
      if (range > firingRange(b, u) * 0.72) dst = target;
      else if (screened(b, u, target)) {
        // Clear a friendly line of fire before turning to engage.
        const flank = u.y > 360 ? -1 : 1;
        dst = point(
          u.x - flank * Math.sin(bearing) * 90,
          u.y + flank * Math.cos(bearing) * 90,
        );
      } else {
        const dir = Math.sin(bearing - u.heading) >= 0 ? 1 : -1;
        face = bearing - (dir * Math.PI) / 2;
      }
    }
    if (ai && u.heal && u.hp < maxHull(u) * 0.38) {
      u.heal = false;
      u.rigging = 100;
      u.hp = Math.min(maxHull(u), u.hp + battleRepair(u));
    }
    if (ai)
      u.chain =
        target.speed > 25 && (target.rigging ?? 100) > 80 && u.slot === 1;
    sail(u, dt, dst, face, !!fleets[u.side].food, b.wind ?? Math.PI / 2);
    if (!broadside(b, n, target) && u.target === undefined)
      enemies.some((e) => broadside(b, n, e));
  }
  for (let j = 0; j < living.length; j++)
    for (const other of living.slice(j + 1)) {
      const u = living[j],
        gap = distance(u, other);
      if (gap >= 55) continue;
      const direction = Math.atan2(other.y - u.y, other.x - u.x);
      const dx = Math.cos(direction) * (55 - gap) * 0.5,
        dy = Math.sin(direction) * (55 - gap) * 0.5;
      Object.assign(u, point(u.x - dx, u.y - dy));
      Object.assign(other, point(other.x + dx, other.y + dy));
    }
  b.fx = b.fx.filter((f) => (f.t -= dt) > 0);
  b.shots = b.shots.filter((shot) => {
    if ((shot.time -= dt) > 0) return true;
    const hit = living
      .filter(
        (u) =>
          u.side !== b.units[shot.from].side &&
          u.hp > 0 &&
          distance(shot, u) <
            (u.kind === "scout" ? 19 : u.kind === "line" ? 33 : 26),
      )
      .sort((a, c) => distance(a, shot) - distance(c, shot))[0];
    if (hit) {
      const record = (b.units[shot.from].service ??= emptyService());
      record.hits++;
      record.damage += Math.min(hit.hp, shot.damage);
      hit.hp = Math.max(0, hit.hp - shot.damage);
      if (shot.chain) hit.rigging = Math.max(35, (hit.rigging ?? 100) - 35);
      if (!hit.hp) hit.sankAt = b.time;
    }
    b.fx.push({ x: shot.x, y: shot.y, t: 0.85, hit: !!hit });
    return false;
  });
  const strength = fleets.map((_, side) =>
    b.units.reduce((hp, u) => hp + (u.side === side ? u.hp : 0), 0),
  );
  if (!strength[0] && !strength[1]) {
    // Simultaneous destruction leaves the last defending hull barely afloat.
    living.find((u) => u.side === 1)!.hp = 1;
    return 1;
  }
  if (!strength[0] || !strength[1]) return strength[0] ? 0 : 1;
  if (b.time <= 0) {
    const start = fleets.map((s) =>
      s.members.reduce((sum, h) => sum + h.hp, 0),
    );
    return Math.min(start[0], strength[0]) * start[1] >
      Math.min(start[1], strength[1]) * start[0]
      ? 0
      : 1;
  }
  return undefined;
}
