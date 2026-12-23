import { syncNavies } from "./navies.js";
import { peaceful } from "../diplomacy/diplomacy.js";
import {
  type Fleet,
  type Game,
  type Order,
  type Port,
  type Hull,
  at,
  besieging,
  canMove,
  dist,
  has,
  land,
  near,
  openPorts,
  paths,
  stats,
  tradeLane,
  vessel,
  LIMIT,
} from "../core/world.js";
import { journal, radius, visible } from "../core/sight.js";

type Move = (g: Game, s: Fleet, path: number[]) => void;
export const detached = (g: Game, s: Fleet) =>
  g.ships.find(
    (v) => v.shuttle?.slot !== undefined && v.shuttle.target === s.id,
  );

export function standingOrder(g: Game, s: Fleet, a: Order) {
  if (a.type === "explore") {
    if (
      typeof a.enabled !== "boolean" ||
      (a.enabled && (s.route || s.escort || s.shuttle || besieging(g, s)))
    )
      throw Error("Choose a free fleet to explore.");
    s.explore = a.enabled;
  } else if (a.threshold === 0) {
    const tender = detached(g, s);
    if (tender) tender.shuttle!.leg = "return";
    if (s.shuttle?.slot !== undefined) {
      const parent = vessel(g, s.shuttle.target);
      if (parent) delete parent.restock;
      s.shuttle.leg = "return";
      s.autoNote = "Recalled to fleet";
      return;
    }
    delete s.shuttle;
    delete s.restock;
  } else {
    if (
      !Number.isInteger(a.threshold) ||
      a.threshold! < 10 ||
      a.threshold! > 90
    )
      throw Error("Choose a threshold from 10% to 90%.");
    if (
      besieging(g, s) ||
      s.route ||
      s.escort ||
      s.shuttle?.slot !== undefined ||
      detached(g, s) ||
      !has(s, "supply")
    )
      throw Error("Select a fleet with an available supply ship.");
    if (s.members.length === 1) {
      const target = vessel(g, a.target);
      if (
        !target ||
        target === s ||
        target.owner !== s.owner ||
        target.shuttle ||
        g.ships.some((v) => v.shuttle?.target === s.id)
      )
        throw Error("Choose another friendly fleet to supply.");
      s.explore = false;
      s.shuttle = { target: target.id, leg: "wait" };
    } else if (a.target !== undefined && a.target !== s.id) {
      throw Error("A mixed fleet supplies its own ships.");
    }
    s.restock = a.threshold;
  }
  delete s.autoNote;
}

// Public campaign orders use fleet IDs. Keep the same hull, registry number,
// upgrades, health and service record throughout a supply run.
function dockPath(g: Game, s: Fleet, hull: Hull, stocked = true) {
  const k = stats({ members: [hull] });
  let best: { port: Port; path: number[] } | undefined;
  for (const port of openPorts(g, s.owner).sort(
    (a, b) => dist(a.p, s.p) - dist(b.p, s.p),
  )) {
    if (
      (stocked && port.stock <= 0) ||
      dist(port.p, s.p) - 1 > Math.floor(s.food / k.burn)
    )
      continue;
    if (best && dist(port.p, s.p) - 1 >= best.path.length) break;
    const path = tradeLane(g, s.p, port.p, true);
    if (
      (!path.length && dist(s.p, port.p) !== 1) ||
      path.length * k.burn > Math.min(k.cap, s.food)
    )
      continue;
    if (!best || path.length < best.path.length) best = { port, path };
  }
  return best;
}

export function dispatch(g: Game, s: Fleet, move: Move) {
  if (
    !s.restock ||
    s.shuttle ||
    detached(g, s) ||
    s.route ||
    s.escort ||
    s.food * 100 > stats(s).cap * s.restock
  )
    return;
  const slot = s.members.findIndex((h) => h.kind === "supply");
  if (slot < 0 || s.members.length < 2) {
    delete s.restock;
    return;
  }
  if (!s.mp || besieging(g, s)) {
    s.autoNote = "Supply ship waiting for movement";
    return;
  }
  const hull = s.members[slot],
    independent = { ...hull, admiral: undefined },
    dock = dockPath(g, s, independent);
  if (!dock) {
    s.autoNote = "No stocked harbor in range";
    return;
  }
  if (!dock.path.length) {
    s.autoNote = "Refilling at " + dock.port.name;
    return;
  }
  const burn = stats({ members: [independent] }).burn;
  s.members.splice(slot, 1);
  const food = Math.max(dock.path.length * burn, s.food - stats(s).cap);
  s.food -= food;
  const tender: Fleet = {
    owner: s.owner,
    id: g.next++,
    name: s.name + " · Tender",
    p: s.p,
    members: [hull],
    mp: Math.min(s.mp, stats({ members: [independent] }).speed),
    food,
    steps: 0,
    trail: [],
    shuttle: { target: s.id, slot, harbor: dock.port.p, leg: "load" },
    autoNote: "Heading to " + dock.port.name,
  };
  g.ships.push(tender);
  syncNavies(g, s.owner);
  move(g, tender, [dock.path[0]]);
  s.autoNote = "Tender sent to " + dock.port.name;
}

function runShuttle(g: Game, s: Fleet, move: Move) {
  const run = s.shuttle!,
    target = vessel(g, run.target);
  if (
    !target ||
    target.owner !== s.owner ||
    target.shuttle ||
    !has(s, "supply")
  ) {
    delete s.shuttle;
    delete s.restock;
    s.autoNote = "Assignment ended";
    return;
  }
  const k = stats(s),
    parent = stats(target);
  if (run.leg === "wait") {
    s.autoNote = "Watching " + target.name;
    if (target.food * 100 > parent.cap * s.restock!) return;
    run.leg = "load";
  }
  const travel = (path: number[]) => {
    const steps = path.slice(0, Math.min(s.mp, Math.floor(s.food / k.burn)));
    if (steps.length) move(g, s, steps);
  };
  if (run.leg === "load") {
    const dock = dockPath(g, s, s.members[0]);
    run.harbor = dock?.port.p;
    if (!dock) {
      s.autoNote = "No stocked harbor in range";
      return;
    }
    travel(dock.path);
    s.autoNote = "Loading at " + dock.port.name;
    if (dist(s.p, dock.port.p) !== 1) return;
    const load = Math.min(k.cap - s.food, dock.port.stock);
    s.food += load;
    dock.port.stock -= load;
    run.leg = "return";
  }
  // Resolve the live recipient after exploration and convoy movement, every turn.
  const path = tradeLane(g, s.p, target.p, true);
  s.autoNote = "Returning to " + target.name;
  if (dist(s.p, target.p) > 1 && !path.length) {
    s.autoNote = "Rendezvous blocked";
    return;
  }
  if (path.length * k.burn > s.food) {
    const dock = dockPath(g, s, s.members[0]);
    if (dock && s.food < k.cap) run.leg = "load";
    s.autoNote = "Recipient beyond range · move closer";
    return;
  }
  travel(path);
  if (dist(s.p, target.p) !== 1) return;
  const rejoin = run.slot !== undefined && target.members.length < LIMIT;
  let delivered = s.food;
  if (rejoin) {
    target.members.splice(
      Math.min(run.slot!, target.members.length),
      0,
      s.members[0],
    );
    g.ships = g.ships.filter((v) => v !== s);
    syncNavies(g, s.owner);
    target.mp = Math.min(target.mp, s.mp, stats(target).speed);
  } else {
    const home = dockPath(g, s, s.members[0], false);
    const reserve = home ? Math.max(10, home.path.length * k.burn) : s.food;
    delivered = Math.min(
      parent.cap - target.food,
      Math.max(0, s.food - reserve),
    );
    s.food -= delivered;
    run.leg = "wait";
    s.autoNote = "Watching " + target.name;
  }
  if (!rejoin && !delivered) {
    s.autoNote = "Delivery paused · keeping return stores";
    return;
  }
  target.food += delivered;
  target.autoNote =
    (rejoin ? "Tender rejoined · " : "Delivery · ") + delivered + " stores";
  journal(
    g,
    "Turn " +
      g.turn +
      " · " +
      target.name +
      " received " +
      delivered +
      " stores.",
    [target.owner],
  );
}

// Search only charted water for a route to the edge of the player's survey.
function explore(g: Game, s: Fleet, move: Move) {
  if (besieging(g, s)) return;
  if (!canMove(s)) {
    if (s.mp) s.autoNote = "Exploration paused · needs stores";
    return;
  }
  const clear = visible(g, s.owner),
    known = new Set([...(g.charts?.[s.owner]?.known ?? []), ...clear]);
  const danger = g.ships.filter(
    (v) =>
      v.owner !== s.owner && !peaceful(g, s.owner, v.owner) && clear.has(v.p),
  );
  if (danger.some((v) => dist(s.p, v.p) <= 3)) {
    s.autoNote = "Exploration paused · enemy nearby";
    return;
  }
  const k = stats(s),
    range = Math.floor(s.food / k.burn);
  const harbors = openPorts(g, s.owner).filter((o) => o.stock > 0);
  // Multi-source distances to safe berths, accounting for land and traffic.
  const home = new Map<number, number>();
  for (const o of harbors)
    for (const p of near(o.p))
      if (!land(g, p) && (!at(g, p) || p === s.p)) home.set(p, 0);
  const blocked = new Set([...g.ports, ...g.ships].map((v) => v.p));
  blocked.delete(s.p);
  for (const [p, d] of home)
    for (const q of near(p))
      if (known.has(q) && !blocked.has(q) && !home.has(q)) home.set(q, d + 1);
  const reach = paths(g, s, Math.min(range, 32), known, true);
  const r = radius(s);
  let best: number[] = [],
    score = -Infinity;
  const returning = (home.get(s.p) ?? Infinity) + 2 >= range;
  for (const [p, path] of reach) {
    if (
      !path.length ||
      (score > 0 && score * path.length >= 3 * r * (r + 1) + 1) ||
      path.some((q) => danger.some((v) => dist(q, v.p) <= 2))
    )
      continue;
    if (returning) {
      if (
        (home.get(p) ?? Infinity) < (home.get(best.at(-1) ?? s.p) ?? Infinity)
      )
        best = path;
      continue;
    }
    if ((home.get(p) ?? Infinity) + path.length > range) continue;
    // Count unexplored tiles in the sight radius, without reading their contents.
    const ring = new Set([p]);
    let gain = 0;
    for (const q of ring) {
      if (!known.has(q)) gain++;
      if (dist(q, p) < r) for (const v of near(q)) ring.add(v);
    }
    const value = gain / Math.max(path.length, canMove(s));
    if (gain && value > score) {
      score = value;
      best = path;
    }
  }
  if (!best.length && !returning && home.has(s.p) && s.food < k.cap)
    for (const [p, path] of reach)
      if (
        (home.get(p) ?? Infinity) <
          (home.get(best.at(-1) ?? s.p) ?? Infinity) &&
        !path.some((q) => danger.some((v) => dist(q, v.p) <= 2))
      )
        best = path;
  const leg = [];
  for (const q of best.slice(0, canMove(s))) {
    if (!clear.has(q)) break;
    leg.push(q);
  }
  if (leg.length) move(g, s, leg);
  s.autoNote = leg.length
    ? returning
      ? "Returning for stores"
      : "Charting new waters"
    : "Exploration paused · no safe course";
}

export function automate(g: Game, move: Move) {
  for (const s of [...g.ships])
    if (g.players[s.owner].human) {
      dispatch(g, s, move);
      if (s.explore) explore(g, s, move);
    }
  for (const s of [...g.ships]) if (s.shuttle) runShuttle(g, s, move);
}

export function reconcile(g: Game) {
  for (const s of g.ships) {
    if (s.shuttle && !vessel(g, s.shuttle.target)) {
      delete s.shuttle;
      delete s.restock;
      s.autoNote = "Supply assignment ended · fleet lost";
    }
    if (
      s.restock &&
      !s.shuttle &&
      (s.members.length === 1 || !has(s, "supply")) &&
      !detached(g, s)
    ) {
      delete s.restock;
      s.autoNote = "Supply ship lost";
    }
  }
}
