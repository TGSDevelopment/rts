import { journal, visible, passage } from "./sight.js";
import {
  type Game,
  type Fleet,
  type Port,
  type Order,
  type Kind,
  type Hull,
  stats,
  has,
  warship,
  LIMIT,
  hull,
  approach,
  at,
  create as make,
  defended,
  dist,
  factions,
  fleet,
  guard,
  land,
  launch,
  near,
  odds,
  paths,
  ports,
  price,
  rating,
  specs,
  vessel,
  tradeLane,
} from "./world.js";
import { deploy, command, simulate } from "./tactics.js";
import {
  captureCrew,
  canBuild,
  berth,
  buildCost,
  facade,
  level,
  maxLevel,
  recruitment,
  repairCost,
  season,
  settle,
  workCost,
  workOrder,
  works,
} from "./colony.js";
export function create(seed: number, humans: number[]) {
  const g = make(seed, humans);
  for (const o of g.ports) if (o.owner >= 0) settle(o, g.turn);
  return g;
}
export function upgradeSave(g: Game) {
  for (const o of g.ports) if (o.owner >= 0) settle(o, g.turn);
  for (const s of g.ships) {
    if (s.members) continue;
    const legacy = s as Fleet & Hull;
    s.members = [{ kind: legacy.kind, hp: legacy.hp, xp: legacy.xp }];
    s.trail = [];
    s.steps = 0;
    // Old single-ship live duels can be replayed from the engagement decision.
    if (g.duel?.live) {
      delete g.duel.live;
      g.duel.deadline = Date.now() + 45000;
    }
  }
}
function organize(g: Game, s: Fleet, a: Order) {
  const port = ports(g, s.owner).find((o) => dist(o.p, s.p) === 1);
  requireRule(port, "Dock beside a friendly port first.");
  requireRule(!s.route && !s.escort, "End the assignment first.");
  if (a.type === "detach") {
    const index = a.target!;
    requireRule(
      Number.isInteger(index) && s.members[index] && s.members.length > 1,
    );
    const berth = near(port.p).find((p) => !land(g, p) && !at(g, p));
    requireRule(berth !== undefined, "Free a berth at the port first.");
    const cap = stats(s).cap;
    const [member] = s.members.splice(index, 1);
    const other = launch(g, s.owner, berth, member.kind);
    other.members = [member];
    other.mp = Math.min(s.mp, other.mp);
    other.food = Math.round((s.food * other.food) / cap);
    s.food -= other.food;
    return;
  }
  if (a.type === "merge") {
    const other = vessel(g, a.target);
    requireRule(
      other &&
        s !== other &&
        s.owner === other.owner &&
        !other.route &&
        !other.escort &&
        dist(port.p, other.p) === 1,
      "Both fleets must be free at this port.",
    );
    requireRule(
      other.members.length + s.members.length <= LIMIT,
      "Five ships per fleet.",
    );
    s.members.push(...other.members);
    s.food += other.food;
    s.mp = Math.min(s.mp, other.mp, stats(s).speed);
    g.ships = g.ships.filter((v) => v !== other);
    return;
  }
  const k = a.kind!;
  requireRule(s.members.length < LIMIT, "Five ships per fleet.");
  requireRule(canBuild(port, k), "This port cannot build that design yet.");
  spend(g, s.owner, price(s.owner, k), specs[k].wood, specs[k].crew);
  s.members.push(hull(k));
  s.food += specs[k].cap;
  s.mp = Math.min(s.mp, stats(s).speed);
}
function requireRule(
  ok: unknown,
  reason = "That order is unavailable.",
): asserts ok {
  if (!ok) throw Error(reason);
}
function log(g: Game, msg: string, ...owners: number[]) {
  journal(g, "Turn " + g.turn + " · " + msg, owners);
  g.log.unshift("Turn " + g.turn + " · " + msg);
  g.log.length = Math.min(60, g.log.length);
}
function spend(g: Game, i: number, gold: number, wood = 0, crew = 0) {
  const p = g.players[i];
  requireRule(
    p.gold >= gold && p.wood >= wood && p.crew >= crew,
    "Insufficient gold, timber or crew.",
  );
  p.gold -= gold;
  p.wood -= wood;
  p.crew -= crew;
}
function move(g: Game, s: Fleet, path: number[]) {
  passage(g, s, path);
  if (path.length) {
    s.trail = [...s.trail, ...path].slice(-12);
    s.steps += path.length;
    s.p = path.at(-1)!;
  }
  s.mp -= path.length;
  s.food -= path.length * stats(s).burn;
}
function cancel(g: Game, s: Fleet) {
  delete s.route;
  delete s.escort;
  for (const v of g.ships) if (v.escort === s.id) delete v.escort;
}
function checkWin(g: Game) {
  const alive = g.players
    .map((_, i) => i)
    .filter((i) => ports(g, i).length || fleet(g, i).length);
  g.winner = alive.find((i) => ports(g, i).length >= 8 || alive.length === 1);
}
function claim(g: Game, s: Fleet, o: Port) {
  requireRule(
    !s.route &&
      !s.escort &&
      s.mp > 0 &&
      dist(s.p, o.p) === 1 &&
      o.owner !== s.owner,
    "Move alongside with one movement point left.",
  );
  requireRule(warship(s), "Send a scout or warship.");
  if (o.owner < 0) {
    spend(g, s.owner, 120, 35, 10);
    o.level = 1;
    o.stock = 40;
    settle(o, g.turn);
  } else {
    requireRule(!defended(g, o), "Sink the defending ships first.");
    const crew = captureCrew(o);
    requireRule(
      g.players[s.owner].crew >= crew,
      "Storming this fort takes " + crew + " crew.",
    );
    spend(g, s.owner, 0, 0, crew);
    for (const v of g.ships)
      if (v.route && (v.route.from === o.p || v.route.to === o.p)) cancel(g, v);
    // The assault breaches the walls and leaves the townsfolk wary.
    if (level(o, "fort")) o.works!.fort! -= 1;
    o.taken = g.turn;
    o.happy = Math.min(o.happy ?? 30, 30);
    o.morale = 20;
    o.history = [];
    settle(o, g.turn);
  }
  const prior = o.owner;
  o.owner = s.owner;
  const old = g.charts?.[prior];
  if (old) old.islands[o.p] = facade(o, g.turn);
  s.mp = 0;
  log(g, factions[s.owner].name + " took " + o.name + ".", s.owner, prior);
  checkWin(g);
}
function build(g: Game, i: number, o: Port, k: Kind, escorts: Kind[] = []) {
  requireRule(
    Array.isArray(escorts) && escorts.length < LIMIT,
    "Five ships per fleet.",
  );
  const kinds = [k, ...escorts];
  requireRule(
    kinds.every((v) => canBuild(o, v)),
    "This port cannot build that design yet.",
  );
  const p = berth(g, o);
  requireRule(p !== undefined, "Clear a berth first.");
  const cost = buildCost(i, kinds);
  spend(g, i, cost.gold, cost.wood, cost.crew);
  const ship = launch(g, i, p, k, undefined, escorts);
  log(
    g,
    ship.name +
      " launched at " +
      o.name +
      " · " +
      kinds.map((k) => specs[k].name).join(", ") +
      ".",
    i,
  );
}
function refuel(s: Fleet, source: Port | Fleet) {
  const stock =
    "stock" in source ? source.stock : Math.max(0, source.food - 10);
  const n = Math.min(stock, stats(s).cap - s.food);
  if ("stock" in source) source.stock -= n;
  else source.food -= n;
  s.food += n;
  return n;
}
export function order(g: Game, i: number, a: Order) {
  requireRule(g.winner === undefined, "Campaign complete.");
  const p = g.players[i];
  requireRule(p?.human);
  if (g.duel) {
    duelOrder(g, i, a);
    return;
  }
  requireRule(!p.done, "Waiting for the other captains.");
  const o = land(g, a.id!),
    s = vessel(g, a.id),
    t = vessel(g, a.target),
    dest = land(g, a.target!);
  if (a.type === "end") {
    p.done = true;
    if (
      g.players.every(
        (v, j) =>
          !v.human || v.done || (!fleet(g, j).length && !ports(g, j).length),
      )
    )
      resolveTurn(g);
    return;
  }
  if (["build", "upgrade", "recruit", "improve"].includes(a.type)) {
    requireRule(o && o.owner === i);
    settle(o, g.turn);
    if (a.type === "recruit") {
      const r = recruitment(o);
      requireRule(
        o.pop! >= r.crew + 10,
        "Too few settlers to recruit. Let the population grow.",
      );
      spend(g, i, r.gold);
      p.crew += r.crew;
      o.pop! -= r.crew;
      o.drafted = g.turn;
    }
    if (a.type === "improve") {
      const k = a.work!;
      requireRule(
        typeof k === "string" && Object.hasOwn(works, k),
        "Unknown improvement.",
      );
      requireRule(
        level(o, k) < maxLevel(o),
        o.level === 2
          ? "Already fully improved."
          : "Upgrade to a base for further levels.",
      );
      const cost = workCost(o, k);
      spend(g, i, cost.gold, cost.wood);
      o.works![k] = level(o, k) + 1;
    }
    if (a.type === "upgrade") {
      requireRule(o.level === 1);
      spend(g, i, 200, 65);
      o.level = 2;
    }
    if (a.type === "build") build(g, i, o, a.kind!, a.escorts);
    return;
  }
  requireRule(s && s.owner === i, "Select your ship.");
  if (["detach", "merge", "commission"].includes(a.type))
    return organize(g, s, a);
  if (a.type === "cancel") {
    cancel(g, s);
    return;
  }
  if (a.type === "refuel" || a.type === "repair") {
    requireRule(
      dest && dest.owner === i && dist(dest.p, s.p) === 1,
      "Sail next to a friendly port.",
    );
    if (a.type === "refuel")
      requireRule(refuel(s, dest) > 0, "Hold full or harbor empty.");
    else {
      requireRule(stats(s).hp < stats(s).max);
      const cost = repairCost(dest);
      spend(g, i, cost.gold, cost.wood);
      for (const h of s.members) h.hp = specs[h.kind].hp;
    }
    return;
  }
  if (a.type === "transfer") {
    requireRule(has(s, "supply") && t && t.owner === i && dist(s.p, t.p) === 1);
    requireRule(
      refuel(t, s) > 0,
      "Hold full or only emergency rations remain.",
    );
    return;
  }
  requireRule(!s.route && !s.escort, "Cancel the assignment first.");
  switch (a.type) {
    case "sail": {
      const path = paths(g, s, undefined, visible(g, i)).get(a.target!);
      requireRule(path?.length, "That hex is out of range.");
      move(g, s, path);
      return;
    }
    case "claim":
      requireRule(dest);
      claim(g, s, dest);
      return;
    case "attack": {
      const clear = visible(g, i);
      requireRule(
        t && t.owner !== i && s.mp > 0 && s.food > 0 && clear.has(t.p),
      );
      const path = approach(g, s, t.p, clear);
      requireRule(
        path && path.length < s.mp,
        "Keep one movement point to attack.",
      );
      move(g, s, path);
      s.mp = 0;
      encounter(g, s, guard(g, t));
      return;
    }
    case "route": {
      const from = ports(g, i).find((o) => dist(o.p, s.p) === 1);
      requireRule(
        from && has(s, "trade") && dest && dest.owner === i && dest !== from,
        "Dock a merchant beside a different friendly port.",
      );
      requireRule(dist(from.p, dest.p) <= 32, "Choose a port within 32 hexes.");
      s.route = { from: from.p, to: dest.p, cargo: Math.min(25, from.stock) };
      from.stock -= s.route.cargo;
      return;
    }
    case "escort": {
      requireRule(
        t?.route &&
          t.owner === i &&
          warship(s) &&
          dist(s.p, t.p) === 1 &&
          guard(g, t) === t,
        "Move next to an unguarded trading ship.",
      );
      s.escort = t.id;
      return;
    }
    default:
      throw Error("Unknown order.");
  }
}

function trade(g: Game, s: Fleet) {
  const r = s.route!,
    dest = land(g, r.to)!,
    escort = guard(g, s);
  const escorting = escort !== s;
  for (let n = 0; s.mp > 0 && dist(s.p, dest.p) > 1; n++) {
    if (
      s.food < stats(s).burn ||
      (escorting && (!escort.mp || escort.food < stats(escort).burn))
    )
      break;
    const next = tradeLane(g, s.p, dest.p, true)[0];
    if (next === undefined) break;
    if (escorting) move(g, escort, [s.p]);
    move(g, s, [next]);
  }
  if (dist(s.p, dest.p) === 1) {
    const gold = 50 + dist(r.from, r.to) * 5 + (s.owner === 3 ? 25 : 0);
    g.players[s.owner].gold += gold;
    dest.stock += r.cargo;
    log(
      g,
      s.name +
        " delivered " +
        r.cargo +
        " supplies to " +
        dest.name +
        " · +" +
        gold +
        " gold.",
      s.owner,
    );
    refuel(s, dest);
    if (escorting) refuel(escort, dest);
    r.cargo = Math.min(25, Math.max(0, dest.stock - 35));
    dest.stock -= r.cargo;
    [r.from, r.to] = [r.to, r.from];
  }
  if (s.food < stats(s).burn || (escorting && escort.food < stats(escort).burn))
    log(g, s.name + " needs resupply at sea.", s.owner);
}
function bot(g: Game, i: number) {
  const pl = g.players[i],
    bases = ports(g, i);
  if (!bases.length && !fleet(g, i).length) return;
  if (
    bases.length &&
    fleet(g, i).length < 5 &&
    pl.gold >= 200 &&
    pl.wood >= 40
  ) {
    if (pl.crew < 30) {
      pl.crew += 20;
      pl.gold -= 45;
    }
    const b = bases.find((o) =>
      near(o.p).some((p) => !land(g, p) && !at(g, p)),
    );
    const kind = b?.level === 2 ? "brig" : "scout";
    if (b && pl.crew >= specs[kind].crew && pl.gold >= price(i, kind))
      build(g, i, b, kind);
  }
  // Invest surplus in one island improvement a turn, keeping a war chest.
  const plan = bases
    .flatMap((o) => workOrder.map((k) => [o, k] as const))
    .filter(([o, k]) => level(o, k) < maxLevel(o))
    .sort(([o, k], [q, j]) => workCost(o, k).gold - workCost(q, j).gold)
    .find(([o, k]) => {
      const c = workCost(o, k);
      return pl.gold - c.gold >= 250 && pl.wood - c.wood >= 40;
    });
  if (plan) {
    const [o, k] = plan,
      c = workCost(o, k);
    settle(o, g.turn);
    spend(g, i, c.gold, c.wood);
    o.works![k] = level(o, k) + 1;
  }
  for (const s of fleet(g, i)) {
    if (!s.mp || s.route || s.escort || g.winner !== undefined) continue;
    const nearest = <T extends { p: number }>(values: T[]) =>
      values.sort((a, b) => dist(a.p, s.p) - dist(b.p, s.p))[0];
    if (has(s, "supply")) {
      for (const v of fleet(g, i)) if (dist(s.p, v.p) === 1) refuel(v, s);
      continue;
    }
    if (has(s, "trade")) {
      const from = bases.find((b) => dist(s.p, b.p) === 1),
        to = nearest(bases.filter((b) => b !== from));
      if (from && to && dist(from.p, to.p) < 24)
        s.route = { from: from.p, to: to.p, cargo: 0 };
      continue;
    }
    const clear = visible(g, i);
    const enemy = nearest(
      g.ships.filter((v) => v.owner !== i && clear.has(v.p)),
    );
    const island = nearest(
      g.ports.filter((o) => o.owner < 0 && clear.has(o.p)),
    );
    const home = nearest([...bases]);
    const resupply = s.food < stats(s).burn * 5 && home;
    const hunting = enemy && dist(enemy.p, s.p) <= 7;
    const target = resupply || (hunting ? enemy : island);
    if (!target) continue;
    let best: number[] = [];
    for (const [p, path] of paths(g, s))
      if (dist(p, target.p) < dist(best.at(-1) ?? s.p, target.p)) best = path;
    move(g, s, best);
    if (!s.mp || dist(target.p, s.p) !== 1 || resupply) continue;
    if (hunting && s.food) {
      s.mp = 0;
      g.queue.push([s.id, guard(g, enemy).id]);
    } else if (
      !hunting &&
      g.turn % 4 === 0 &&
      pl.gold >= 120 &&
      pl.wood >= 35 &&
      pl.crew >= 10 &&
      bases.length < 8
    ) {
      claim(g, s, island);
      bases.push(island);
    }
  }
}
function resolveTurn(g: Game) {
  g.resolving = true;
  for (const s of g.ships) if (s.route) trade(g, s);
  for (let i = 0; i < 4; i++)
    if (!g.players[i].human && g.winner === undefined) bot(g, i);
  nextEncounter(g);
}
function nextEncounter(g: Game) {
  while (g.queue.length && g.winner === undefined) {
    const [x, y] = g.queue.shift()!,
      a = vessel(g, x),
      b = vessel(g, y);
    if (!a || !b) continue;
    if (g.players[a.owner].human || g.players[b.owner].human) {
      encounter(g, a, b);
      return;
    }
    quick(g, a, b);
  }
  if (!g.resolving || g.winner !== undefined) return;
  g.resolving = false;
  g.turn++;
  for (const p of g.players) p.done = false;
  season(g);
  for (const s of g.ships) {
    const dock = ports(g, s.owner).find((o) => dist(s.p, o.p) === 1);
    if (dock) refuel(s, dock);
    s.mp = stats(s).speed;
  }
  checkWin(g);
}
function encounter(g: Game, a: Fleet, b: Fleet) {
  g.duel = { ids: [a.id, b.id], fast: [], deadline: Date.now() + 45000 };
}
function award(g: Game, w: Fleet, l: Fleet, manual: boolean) {
  const gold = (manual ? 150 : 75) + (w.owner === 0 ? 25 : 0),
    food = manual ? 35 : 15,
    xp = manual ? 40 : 20;
  for (const h of w.members) h.xp += xp;
  g.players[w.owner].gold += gold;
  const excess = Math.max(0, w.food + food - stats(w).cap);
  w.food += food - excess;
  const home = ports(g, w.owner)[0];
  if (home) home.stock += excess;
  cancel(g, l);
  g.ships = g.ships.filter((s) => s.id !== l.id);
  const title =
      w.name + " defeated " + l.name + " · " + w.members.length + " survived",
    detail =
      factions[w.owner].name +
      " gained " +
      gold +
      " gold, " +
      (home ? food : food - excess) +
      " supplies and " +
      xp +
      " XP.";
  log(g, title + ". " + detail, w.owner, l.owner);
  if (g.players[w.owner].human || g.players[l.owner].human)
    g.result = { title, detail, id: l.id, audience: [w.owner, l.owner] };
  delete g.duel;
  checkWin(g);
}
function quick(g: Game, a: Fleet, b: Fleet) {
  const [w, l] = Math.random() * 100 < odds(a, b) ? [a, b] : [b, a];
  let loss = Math.min(
    stats(w).hp - 1,
    Math.round(rating(l) * (0.7 + Math.random())),
  );
  for (const h of [...w.members].reverse()) {
    const damage = Math.min(loss, h.hp);
    h.hp -= damage;
    loss -= damage;
  }
  w.members = w.members.filter((h) => h.hp > 0);
  if ((!has(w, "trade") && w.route) || (!warship(w) && w.escort)) cancel(g, w);
  w.food = Math.min(w.food, stats(w).cap);
  award(g, w, l, false);
}
function duelOrder(g: Game, i: number, a: Order) {
  const d = g.duel!,
    side = d.ids.findIndex((id) => vessel(g, id)?.owner === i);
  requireRule(side !== -1, "Only combatants can give orders.");
  if (!d.live) {
    if (a.type === "fast") {
      if (!d.fast.includes(i)) d.fast.push(i);
      tick(g, 0);
      return;
    }
    requireRule(a.type === "manual");
    d.live = deploy(d.ids.map((id) => vessel(g, id)!));
    return;
  }
  command(d.live, side, a);
}
export function tick(g: Game, dt: number) {
  const d = g.duel;
  if (!d) return;
  const ships = d.ids.map((id) => vessel(g, id)!);
  if (!d.live) {
    if (
      Date.now() >= d.deadline ||
      ships.every((s) => !g.players[s.owner].human || d.fast.includes(s.owner))
    ) {
      quick(g, ships[0], ships[1]);
      nextEncounter(g);
    }
    return;
  }
  const b = d.live;
  const side = simulate(b, ships, g.players, dt);
  if (side === undefined) return;
  const w = ships[side];
  w.members = w.members.flatMap((h, index) => {
    const u = b.units.find((v) => v.side === side && v.slot === index)!;
    return u.hp > 0 ? [{ ...h, hp: u.hp }] : [];
  });

  if ((!has(w, "trade") && w.route) || (!warship(w) && w.escort)) cancel(g, w);
  w.food = Math.min(w.food, stats(w).cap);
  award(g, w, ships[1 - side], true);
  nextEncounter(g);
}
