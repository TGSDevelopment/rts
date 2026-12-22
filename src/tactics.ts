import { battleRepair } from "./refit.js";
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
} from "./world.js";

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
      reload: 1,
      heal: true,
    })),
  );
  return { units, time: 150, fx: [], shots: [] };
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
      if (u.heal && u.hp < maxHull(u)) {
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
) {
  const direction = destination
    ? Math.atan2(destination.y - u.y, destination.x - u.x)
    : (face ?? u.heading);
  const delta = diff(direction - u.heading);
  const turn = dt * turnRate(u);
  u.heading = diff(u.heading + clamp(delta, -turn, turn));
  const speed =
    sailingSpeed(u) * (loaded ? 1 : 0.6) * (u.boost > 11 ? 1.75 : 1);
  const wanted = destination
    ? Math.min(speed, distance(u, destination) * 2.7) *
      Math.max(0, Math.cos(delta))
    : 0;
  u.speed += clamp(wanted - u.speed, -dt * 180, dt * 85);
  u.vx = Math.cos(u.heading) * u.speed;
  u.vy = Math.sin(u.heading) * u.speed;
  Object.assign(u, point(u.x + u.vx * dt, u.y + u.vy * dt));
  if (u.course.length && distance(u, u.course[0]) < 12) u.course.shift();
}
function broadside(b: Arena, n: number, target: Fighter) {
  const u = b.units[n],
    range = distance(u, target);
  if (range > reach(u) || u.reload > 0 || u.hold) return false;
  const bearing = Math.atan2(target.y - u.y, target.x - u.x);
  if (Math.abs(Math.cos(bearing - u.heading)) > 0.61) return false;
  // Fire down the length of the enemy deck for a raking bonus.
  const rake = Math.cos(bearing - target.heading);
  const bonus = rake > 0.83 ? 1.8 : rake < -0.83 ? 1.4 : 1;
  const duration = 0.32 + range / 470;
  (u.service ??= emptyService()).shots++;
  b.shots.push({
    from: n,
    start: { x: u.x, y: u.y },
    x: target.x + target.vx * duration * 0.88,
    y: target.y + target.vy * duration * 0.88,
    damage: volley(u, bonus),
    time: duration,
    duration,
  });
  u.reload = reloadTime(u);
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
      if (range > reach(u) * 0.84) dst = target;
      else {
        const dir = Math.sin(bearing - u.heading) >= 0 ? 1 : -1;
        face = bearing - (dir * Math.PI) / 2;
      }
    }
    if (ai && u.heal && u.hp < maxHull(u) * 0.38) {
      u.heal = false;
      u.hp += 20;
    }
    sail(u, dt, dst, face, !!fleets[u.side].food);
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
          distance(shot, u) < 40,
      )
      .sort((a, c) => distance(a, shot) - distance(c, shot))[0];
    if (hit) {
      const record = (b.units[shot.from].service ??= emptyService());
      record.hits++;
      record.damage += Math.min(hit.hp, shot.damage);
      hit.hp = Math.max(0, hit.hp - shot.damage);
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
  if (!strength[0] || !strength[1] || b.time <= 0)
    return strength[0] > strength[1] ? 0 : 1;
  return undefined;
}
