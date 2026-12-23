import {
  automate,
  dispatch,
  standingOrder,
  detached,
  reconcile,
} from "../fleet/automation.js";
import { setTraining, trainFleets } from "../fleet/training.js";
import { seedPods, fish, migrate } from "../environment/whales.js";
import { discoveries, collectFind } from "../environment/explorers.js";
import { forecast, weatherDamage } from "../environment/weather.js";
import { navyOrder, syncNavies } from "../fleet/navies.js";
import { commandRegistry } from "../fleet/captains.js";

import { startSalvo, playSalvo } from "../combat/salvo.js";
import { returnFleets, settleBattle } from "../combat/recovery.js";
import { rewards, sampleOdds } from "../combat/reports.js";
import {
  tradeGold,
  specialties,
  roleDelay,
  branches,
  battery,
  shoreDamage,
  coastalLevel,
  coastalLimit,
  defenses,
  defenseCost,
  charters,
  advance,
  accepts,
  docked,
  voyageUnlock,
} from "../islands/strategy.js";
import {
  isTech,
  requirement,
  unavailable,
  shipRank,
  fittings,
} from "../fleet/refit.js";
import { journal, visible, passage } from "./sight.js";
import {
  type Game,
  rng,
  cell,
  sailingLeg,
  sailingCost,
  W,
  H,
  canMove,
  type Fleet,
  type Port,
  type Order,
  type Hull,
  stats,
  maxHull,
  capacity,
  register,
  sample,
  emptyService,
  has,
  warship,
  LIMIT,
  approach,
  at,
  create as make,
  defended,
  besieging,
  blockaded,
  openPorts,
  relief,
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
  rating,
  specs,
  vessel,
  tradeLane,
} from "./world.js";
import { conditions } from "../combat/waters.js";
import { deploy, command, simulate } from "../combat/tactics.js";
import {
  captureCrew,
  siegeGoal,
  siegeStores,
  assaultCost,
  rallyCost,
  facade,
  level,
  maxLevel,
  repairCost,
  season,
  settle,
  workCost,
  workOrder,
  works,
} from "../islands/colony.js";
import {
  build,
  train,
  captureYard,
  produce,
  manage,
  appoint,
  govern,
  landingForce,
} from "../islands/production.js";
import {
  peaceful,
  negotiations,
  dividend,
  expire,
} from "../diplomacy/diplomacy.js";
import { rivalry, equipRival, aidRival, expedition } from "../ai/rivals.js";
import {
  closeBooks,
  purchase,
  payPowder,
  powderFor,
} from "../islands/economy.js";
import { respond, dispatchTurn } from "../diplomacy/dispatches.js";
import {
  begin,
  adopt,
  bombardment,
  founding,
  commerce,
  studyTurn,
} from "../fleet/research.js";
import { settings, campaignWinner } from "./campaign.js";
export function create(seed: number, humans: number[], custom?: unknown) {
  const rules = settings(custom);
  const g = make(
    seed,
    humans,
    { normal: 5, sparse: 6, dense: 4 }[rules.density],
  );
  g.rules = rules;
  const factor = { normal: 1, scarce: 0.75, rich: 1.5 }[rules.resources];
  for (const p of g.players) {
    if (rules.economy === "advanced")
      p.accounts = {
        iron: Math.floor(36 * factor),
        powder: Math.floor(18 * factor),
        arrears: 0,
        history: [],
      };
    p.gold = Math.floor(p.gold * factor);
    p.wood = Math.floor(p.wood * factor);
    p.crew = Math.floor(p.crew * factor);
  }
  for (const o of g.ports) if (o.owner >= 0) settle(o, g.turn);
  seedPods(g);
  forecast(g);
  return g;
}
export function upgradeSave(g: Game) {
  seedPods(g);
  // Save files from before delegated orders keep their existing manual courses.
  for (const u of g.duel?.live?.units ?? []) u.flagship ??= u.slot === 0;
  for (const o of g.ports) if (o.owner >= 0) settle(o, g.turn);
  const recovering = g.players.flatMap(
    (p) => p.recovery?.map((r) => r.fleet) ?? [],
  );
  for (const s of [...g.ships, ...recovering]) {
    if (s.members) {
      for (const h of s.members) register(g, h);
      continue;
    }
    const legacy = s as Fleet & Hull;
    s.members = [
      register(g, { kind: legacy.kind, hp: legacy.hp, xp: legacy.xp }),
    ];
    s.trail = [];
    s.steps = 0;
    // Old single-ship live duels can be replayed from the engagement decision.
    if (g.duel?.live) {
      delete g.duel.live;
      g.duel.deadline = Date.now() + 45000;
    }
  }
  g.players.forEach((_, owner) => syncNavies(g, owner));
}
function organize(g: Game, s: Fleet, a: Order) {
  const port = openPorts(g, s.owner).find((o) => dist(o.p, s.p) === 1);
  requireRule(port, "Dock beside a friendly port first.");
  requireRule(!s.route && !s.escort, "End the assignment first.");
  if (a.type === "refit") {
    const index = a.target!,
      t = a.tech;
    requireRule(
      Number.isInteger(index) &&
        s.members[index] &&
        s.members[index].serial === a.serial,
      "Reselect the vessel.",
    );
    requireRule(isTech(t), "Unknown ship upgrade.");
    const h = s.members[index],
      reason = unavailable(h, t, port);
    requireRule(!reason, reason);
    const cost = requirement(h.kind, t)!,
      before = maxHull(h);
    spend(g, s.owner, cost.gold, cost.wood);
    (h.tech ??= []).push(t);
    h.hp += maxHull(h) - before;
    log(
      g,
      s.name +
        " · " +
        (h.name ?? specs[h.kind].name) +
        " #" +
        h.serial +
        " fitted " +
        fittings[t].name +
        " · Rank " +
        shipRank(h),
      s.owner,
    );
    return;
  }
  requireRule(
    !s.restock && !detached(g, s),
    "End auto resupply and wait for the tender before reorganizing.",
  );
  if (a.type === "detach") {
    requireRule(
      !s.voyage,
      "Finish or abandon the campaign before detaching ships.",
    );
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
    syncNavies(g, s.owner);
    other.mp = Math.min(s.mp, stats(other).speed);
    other.food = Math.round((s.food * capacity(member)) / cap);
    s.food -= other.food;
    return;
  }
  if (a.type === "merge") {
    const other = vessel(g, a.target);
    requireRule(
      other &&
        s !== other &&
        s.owner === other.owner &&
        !other.voyage &&
        !besieging(g, other) &&
        !other.route &&
        !other.escort &&
        !other.shuttle &&
        !other.restock &&
        !g.ships.some((v) => v.shuttle?.target === other.id) &&
        dist(port.p, other.p) === 1,
      "Both fleets must be free at this port.",
    );
    requireRule(
      other.members.length + s.members.length <= LIMIT,
      "Five ships per fleet.",
    );
    if (other.honors?.length) {
      requireRule(
        !s.voyage || !other.honors.includes(s.voyage.kind),
        "This fleet already earned that honor.",
      );
      s.honors = [...new Set([...(s.honors ?? []), ...other.honors])];
    }
    s.members.push(...other.members);
    s.food += other.food;
    g.ships = g.ships.filter((v) => v !== other);
    syncNavies(g, s.owner);
    s.mp = Math.min(s.mp, other.mp, stats(s).speed);
    return;
  }
  requireRule(s.members.length < LIMIT, "Five ships per fleet.");
  build(g, port, a.kind!, [], s.id);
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
  if (p.veterans) p.veterans = Math.min(p.veterans, p.crew);
}
function deployLanding(g: Game, i: number, cost: number) {
  const p = g.players[i],
    troops = Math.min(p.landing ?? 0, cost);
  spend(g, i, 0, 0, cost - troops);
  if (troops) p.landing! -= troops;
}
function move(g: Game, s: Fleet, path: number[]) {
  path = sailingLeg(g, s, path);
  const cost = sailingCost(g, s.p, path);
  passage(g, s, path);
  if (path.length) {
    s.trail = [...s.trail, ...path].slice(-12);
    s.steps += path.length;
    for (const h of s.members)
      (h.service ??= emptyService()).sailed += path.length;
    if (s.voyage?.kind === "survey" && has(s, "scout")) {
      for (const q of path)
        for (const o of g.ports)
          if (o.owner < 0 && dist(o.p, q) === 1) advance(s, "survey", o.p);
    }
    s.p = path.at(-1)!;
  }
  s.mp = Math.max(0, s.mp - cost);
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
  g.winner = campaignWinner(g, alive);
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
    o.owner = s.owner;
    o.level = 1;
    o.stock =
      (s.honors?.includes("colony") ? 65 : 40) + founding(g.players[s.owner]);
    settle(o, g.turn);
    if (s.voyage?.kind === "colony" && !s.voyage.count)
      advance(s, "colony", o.p);
    s.mp = 0;
    log(g, factions[s.owner].name + " founded " + o.name + ".", s.owner);
    collectFind(g, s, o);
    checkWin(g);
    return;
  }
  requireRule(!peaceful(g, s.owner, o.owner), "A treaty protects this port.");
  requireRule(!o.siege, "A landing party is already ashore.");
  requireRule(!defended(g, o), "Sink the defending ships first.");
  const crew = captureCrew(o);
  requireRule(
    landingForce(g.players[s.owner]) >= crew,
    "This landing needs " + crew + " landing strength.",
  );
  requireRule(
    s.food >= siegeStores(o),
    "Load supplies for the first siege turn.",
  );
  const guns = battery(o, g.turn);
  if (!guns.silent) {
    requireRule(
      stats(s).hp - s.members.length >= guns.damage,
      "Too damaged to land. Bombard first.",
    );
    shoreDamage(s, guns.damage);
  }
  deployLanding(g, s.owner, crew);
  s.mp = 0;
  o.siege = {
    attacker: s.owner,
    fleet: s.id,
    progress: 0,
    goal: siegeGoal(o),
    rallied: false,
    assault: false,
    gold: 0,
    wood: 0,
  };
  log(
    g,
    "Siege of " +
      o.name +
      " · " +
      s.name +
      " landed " +
      crew +
      " landing strength. The harbor is closed.",
    s.owner,
    o.owner,
  );
}

function rally(g: Game, o: Port) {
  const siege = o.siege!;
  o.stock -= rallyCost;
  siege.rallied = true;
  siege.goal++;
  log(
    g,
    "Siege of " + o.name + " · The garrison raised a second barricade.",
    o.owner,
    siege.attacker,
  );
}

function finishSiege(g: Game, o: Port, reason?: string) {
  const siege = o.siege!;
  const prior = o.owner;
  delete o.siege;
  // Production was held locally. Pay it once, to whoever holds the port.
  const victor = g.players[reason ? prior : siege.attacker];
  victor.gold += siege.gold;
  victor.wood += siege.wood;
  if (reason) {
    log(
      g,
      "Siege of " + o.name + " lifted · " + reason + " Trade can resume.",
      prior,
      siege.attacker,
    );
    return;
  }
  for (const v of fleet(g, prior)) {
    if (
      v.voyage?.kind === "colony" &&
      v.voyage.count === 1 &&
      v.voyage.islands[0] === o.p
    ) {
      v.voyage.islands = [];
      v.voyage.count = 0;
    }
    if (v.route && (v.route.from === o.p || v.route.to === o.p)) {
      // Cargo already at sea belongs to the merchant, not to the captured port.
      const other = land(g, v.route.from === o.p ? v.route.to : v.route.from);
      if (other?.owner === prior) other.stock += v.route.cargo;
      cancel(g, v);
      log(g, v.name + " lost its route through " + o.name + ".", prior);
    }
  }
  captureYard(o);
  o.owner = siege.attacker;
  if (level(o, "fort")) o.works!.fort! -= 1;
  o.taken = g.turn;
  o.happy = Math.min(o.happy ?? 30, 30);
  o.morale = 20;
  o.history = [];
  settle(o, g.turn);
  const old = g.charts?.[prior];
  if (old) old.islands[o.p] = facade(o, g.turn);
  log(
    g,
    "Siege of " +
      o.name +
      " · " +
      factions[o.owner].name +
      " occupied the port and seized " +
      siege.gold +
      " gold, " +
      siege.wood +
      " timber and " +
      o.stock +
      " stores.",
    prior,
    o.owner,
  );
}

// After encounters, production and docking, so a relief fleet can fight for
// the harbor and captured stores stay intact until the new owner's first order.
function resolveSieges(g: Game) {
  for (const o of g.ports) {
    const siege = o.siege;
    if (!siege) continue;
    const s = vessel(g, siege.fleet);
    if (!s || s.owner !== siege.attacker || !warship(s) || dist(s.p, o.p) !== 1)
      finishSiege(g, o, "The landing party lost naval support.");
    else if (relief(g, o))
      finishSiege(g, o, "Relief ships reached the harbor.");
    else if (s.food < siegeStores(o))
      finishSiege(g, o, "The camp ran out of supplies.");
    else {
      s.food -= siegeStores(o);
      siege.progress += siege.assault ? 2 : 1;
      siege.assault = false;
      if (siege.progress >= siege.goal) finishSiege(g, o);
      else {
        s.mp = 0;
        const stage =
          siege.progress === 1
            ? "The beachhead holds."
            : siege.goal - siege.progress === 1
              ? "The gates are exposed."
              : "Trenches reach the walls.";
        log(
          g,
          "Siege of " +
            o.name +
            " · " +
            stage +
            " " +
            siege.progress +
            "/" +
            siege.goal +
            " advances.",
          siege.attacker,
          o.owner,
        );
      }
    }
  }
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
  if (a.type === "navy" || a.type === "disbandNavy") return navyOrder(g, i, a);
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
  if (a.type === "rally" || a.type === "assault" || a.type === "withdraw") {
    requireRule(o?.siege, "No active siege.");
    const siege = o.siege;
    if (a.type === "rally") {
      requireRule(
        o.owner === i && !siege.rallied && o.stock >= rallyCost,
        "Rally once per siege with " + rallyCost + " local stores.",
      );
      rally(g, o);
    } else {
      requireRule(siege.attacker === i);
      if (a.type === "withdraw") finishSiege(g, o, "The attackers withdrew.");
      else {
        requireRule(
          siege.progress > 0 &&
            !siege.assault &&
            siege.goal - siege.progress >= 2,
          "Establish a beachhead and leave at least two advances.",
        );
        deployLanding(g, i, assaultCost);
        siege.assault = true;
        log(
          g,
          "Siege of " +
            o.name +
            " · Reinforcements are preparing to storm the walls.",
          i,
          o.owner,
        );
      }
    }
    return;
  }
  if (["treaty", "ratify", "refuse"].includes(a.type))
    return negotiations(g, i, a, (msg, ...owners) => log(g, msg, ...owners));
  if (a.type === "iron" || a.type === "powder") return purchase(g, i, a.type);
  if (a.type === "respond") {
    requireRule(typeof a.enabled === "boolean");
    return respond(g, i, a.id!, a.enabled);
  }
  if (a.type === "study") return begin(p, a.study);
  if (a.type === "doctrine") return adopt(p, a.doctrine);
  if (a.type === "specialize") {
    const key = a.specialty;
    requireRule(o && o.owner === i && !o.siege);
    requireRule(
      key && Object.hasOwn(specialties, key) && key !== o.specialty,
      "Choose a different specialization.",
    );
    requireRule(
      !roleDelay(g, o),
      "This port is still adapting to its last specialization.",
    );
    spend(g, i, 120, 35);
    o.specialty = key;
    o.redesigned = g.turn;
    log(g, o.name + " became a " + specialties[key].name + ".", i);
    return;
  }
  if (a.type === "governor") {
    requireRule(o && o.owner === i && !o.siege);
    return appoint(o, a);
  }
  if (a.type === "defense") {
    requireRule(o && o.owner === i);
    requireRule(!o.siege, "The harbor is under siege.");
    const k = a.coast;
    requireRule(
      typeof k === "string" && Object.hasOwn(defenses, k),
      "Unknown coastal defense.",
    );
    requireRule(
      coastalLevel(o, k) < coastalLimit(o),
      "Defense tier unavailable.",
    );
    const c = defenseCost(o, k);
    spend(g, i, c.gold, c.wood);
    (o.coast ??= {})[k] = coastalLevel(o, k) + 1;
    for (const v of fleet(g, i))
      if (v.voyage?.kind === "colony" && v.voyage.islands[0] === o.p)
        advance(v, "colony");
    return;
  }
  if (
    [
      "build",
      "upgrade",
      "recruit",
      "improve",
      "priority",
      "rush",
      "cancelJob",
    ].includes(a.type)
  ) {
    requireRule(o && o.owner === i);
    requireRule(!o.siege, "The harbor is under siege.");
    settle(o, g.turn);
    if (a.type === "recruit") train(g, o, a.course);
    if (["cancelJob", "priority", "rush"].includes(a.type))
      manage(g, o, a.target!, a.type);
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
    if (a.type === "build") build(g, o, a.kind!, a.escorts);
    return;
  }
  requireRule(s && s.owner === i, "Select your ship.");
  if (["renameFleet", "renameShip", "captain"].includes(a.type)) {
    commandRegistry(g, s, a);
    if (a.type === "captain") syncNavies(g, i);
    s.mp = Math.min(s.mp, stats(s).speed);
    return;
  }
  if (a.type === "exercise") return setTraining(g, s, a.enabled);
  if (
    s.training &&
    ["restock", "explore", "route", "escort", "claim"].includes(a.type)
  )
    throw Error("End fleet exercises first.");
  if (a.type === "restock" || a.type === "explore")
    return standingOrder(g, s, a);
  requireRule(!s.shuttle, "End the supply run first.");
  if (a.type === "route" || a.type === "escort")
    requireRule(
      !s.explore && !s.restock && !detached(g, s),
      "End automation first.",
    );
  requireRule(
    !besieging(g, s),
    "Withdraw the landing party at the port first.",
  );
  if (a.type === "charter") {
    const k = a.charter;
    requireRule(typeof k === "string" && Object.hasOwn(charters, k));
    requireRule(
      !s.voyage && !s.honors?.includes(k) && accepts(s, k) && docked(g, s),
      "Choose an eligible fleet alongside a friendly port.",
    );
    s.voyage = { kind: k, count: 0, start: g.turn, islands: [] };
    log(g, s.name + " embarked on " + charters[k].title + ".", i);
    return;
  }
  if (a.type === "abandon") {
    requireRule(s.voyage);
    delete s.voyage;
    return;
  }
  if (a.type === "commend") {
    requireRule(
      s.voyage &&
        voyageUnlock(s) &&
        docked(g, s) &&
        (a.target === 0 || a.target === 1),
      "Finish the voyage and return to port.",
    );
    if (a.target === 0) {
      p.gold += 240;
      p.wood += 55;
    } else for (const h of s.members) h.xp += 60;
    (s.honors ??= []).push(s.voyage.kind);
    log(
      g,
      s.name +
        " completed " +
        charters[s.voyage.kind].title +
        (a.target === 0 ? " · +240 gold and 55 timber" : " · +60 XP per ship"),
      i,
    );
    delete s.voyage;
    return;
  }
  if (["detach", "merge", "commission", "refit"].includes(a.type))
    return organize(g, s, a);
  if (a.type === "cancel") {
    cancel(g, s);
    return;
  }
  if (a.type === "refuel" || a.type === "repair") {
    requireRule(
      dest && !dest.siege && dest.owner === i && dist(dest.p, s.p) === 1,
      "Sail next to a friendly port.",
    );
    if (a.type === "refuel")
      requireRule(refuel(s, dest) > 0, "Hold full or harbor empty.");
    else {
      requireRule(stats(s).hp < stats(s).max);
      const cost = repairCost(dest);
      spend(g, i, cost.gold, cost.wood);
      for (const h of s.members) h.hp = maxHull(h);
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
    case "bombard": {
      requireRule(
        dest &&
          dest.owner >= 0 &&
          dest.owner !== i &&
          !peaceful(g, i, dest.owner) &&
          dist(s.p, dest.p) <= 2 &&
          s.mp > 0 &&
          warship(s),
        "Bring a free warship within two hexes.",
      );
      requireRule(!defended(g, dest), "Clear the defenders first.");
      const guns = battery(dest, g.turn),
        k = stats(s);
      requireRule(
        !guns.silent && s.food >= k.burn,
        "Guns already silent or stores depleted.",
      );
      payPowder(p, s);
      s.mp = 0;
      s.food -= k.burn;
      const damage = k.power + bombardment(p);
      dest.breach = (dest.breach ?? 0) + damage;
      if (dest.breach >= guns.max) {
        dest.silenced = g.turn + 1;
        dest.breach = 0;
      }
      log(
        g,
        s.name +
          " bombarded " +
          dest.name +
          (battery(dest, g.turn).silent
            ? " · Guns silenced through turn " + dest.silenced
            : " · " + damage + " battery damage"),
        i,
        dest.owner,
      );
      return;
    }
    case "claim":
      requireRule(dest);
      claim(g, s, dest);
      return;
    case "attack": {
      const clear = visible(g, i);
      requireRule(
        t &&
          t.owner !== i &&
          !peaceful(g, i, t.owner) &&
          s.mp > 0 &&
          s.food > 0 &&
          clear.has(t.p),
      );
      const path = approach(g, s, t.p, clear);
      requireRule(
        path && sailingCost(g, s.p, path) < s.mp,
        "Keep one movement point to attack.",
      );
      payPowder(p, s);
      move(g, s, path);
      s.mp = 0;
      encounter(g, s, guard(g, t));
      return;
    }
    case "route": {
      const from = openPorts(g, i).find((o) => dist(o.p, s.p) === 1);
      requireRule(
        from &&
          has(s, "trade") &&
          dest &&
          !dest.siege &&
          dest.owner === i &&
          dest !== from,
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
  if (blockaded(g, s.route!)) return;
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
    const gold =
      tradeGold(s, r.from, r.to) +
      commerce(g.players[s.owner], r.cargo, escorting) +
      dividend(g, s.owner, r.cargo);
    g.players[s.owner].gold += gold;
    if (r.cargo > 0) {
      advance(s, "trade");
      const p = g.players[s.owner];
      p.delivered = (p.delivered ?? 0) + r.cargo;
    }
    if (r.cargo > 0)
      (dest.imports ??= []).push({
        turn: g.turn,
        from: r.from,
        cargo: r.cargo,
      });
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
    bases = openPorts(g, i);
  const threatened = ports(g, i).filter((o) => o.siege);
  for (const o of threatened)
    if (!o.siege!.rallied && o.stock >= rallyCost && !relief(g, o)) rally(g, o);
  if (!bases.length && !fleet(g, i).length) return;
  const policy = rivalry(g);
  equipRival(g, i, bases);
  const unassigned = bases.find((o) => !o.specialty);
  if (g.turn >= 5 && unassigned && pl.gold >= 420 && pl.wood >= 100) {
    spend(g, i, 120, 35);
    unassigned.specialty = (
      {
        timber: "timber",
        silver: "market",
        orchard: "farms",
        reef: "fortress",
        cove: "arsenal",
        spires: "fortress",
        salt: "market",
        mangrove: "timber",
        lagoon: "arsenal",
      } as const
    )[unassigned.site ?? "cove"];
    unassigned.redesigned = g.turn;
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
  // Rotate shore investments and favor the weakest harbors.
  const branch = branches[Math.floor(g.turn / 3) % branches.length];
  const watch = bases
    .filter((o) => coastalLevel(o, branch) < coastalLimit(o))
    .sort((a, b) => coastalLevel(a, branch) - coastalLevel(b, branch))[0];
  const priceOfWatch = watch && defenseCost(watch, branch);
  if (
    watch &&
    g.turn % 3 === 0 &&
    pl.gold - priceOfWatch.gold >= 250 &&
    pl.wood - priceOfWatch.wood >= 40
  ) {
    spend(g, i, priceOfWatch.gold, priceOfWatch.wood);
    (watch.coast ??= {})[branch] = coastalLevel(watch, branch) + 1;
  } else if (plan) {
    const [o, k] = plan,
      c = workCost(o, k);
    settle(o, g.turn);
    spend(g, i, c.gold, c.wood);
    o.works![k] = level(o, k) + 1;
  }
  const race = expedition(g, i);
  for (const s of fleet(g, i)) {
    if (
      !s.mp ||
      s.route ||
      s.escort ||
      besieging(g, s) ||
      g.winner !== undefined
    )
      continue;
    const nearest = <T extends { p: number }>(values: T[]) =>
      values.sort((a, b) => dist(a.p, s.p) - dist(b.p, s.p))[0];
    const rescue = nearest([...threatened]);
    if (rescue && warship(s) && dist(rescue.p, s.p) === 1) continue;
    if (has(s, "supply")) {
      if (s.members.length === 1 && bases.length) aidRival(g, s);
      if (!s.shuttle)
        for (const v of fleet(g, i)) if (dist(s.p, v.p) === 1) refuel(v, s);
      continue;
    }
    if (has(s, "trade")) {
      const from = bases.find((b) => dist(s.p, b.p) === 1),
        to = nearest(bases.filter((b) => b !== from));
      if (from && to && dist(from.p, to.p) <= 32) {
        const cargo = Math.min(25, Math.max(0, from.stock - 35));
        from.stock -= cargo;
        s.route = { from: from.p, to: to.p, cargo };
      }
      continue;
    }
    const clear = visible(g, i);
    const prize =
      race?.ship === s && g.discovery && bases.length < policy.settlements
        ? race.island
        : undefined;
    const enemy = nearest(
      g.ships.filter(
        (v) =>
          v.owner !== i &&
          !peaceful(g, i, v.owner) &&
          clear.has(v.p) &&
          (!policy.minOdds || odds(s, guard(g, v)) >= policy.minOdds),
      ),
    );
    // Once expansion stops, patrol instead of waiting forever off a neutral island.
    const island =
      prize ??
      (bases.length < policy.settlements
        ? nearest(g.ports.filter((o) => o.owner < 0 && clear.has(o.p)))
        : undefined);
    const home = nearest([...bases]);
    const reserve = home
      ? Math.max(
          5,
          dist(home.p, s.p) +
            (g.rules?.goal === "navy" ? 2 : stats(s).speed * 2),
        )
      : 5;
    // Raiders can start across the ocean from home. If the return trip
    // is impossible, look for a local foothold instead of stranding them.
    const resupply =
      (!prize || dist(prize.p, s.p) > s.mp) &&
      home &&
      dist(home.p, s.p) - 1 <= Math.floor(s.food / stats(s).burn) &&
      s.food < stats(s).burn * reserve;
    const invasion = nearest(
      g.ports.filter((o) => {
        if (
          o.owner < 0 ||
          o.owner === i ||
          peaceful(g, i, o.owner) ||
          o.siege ||
          !clear.has(o.p)
        )
          return false;
        const guns = battery(o, g.turn);
        return (
          !defended(g, o) &&
          landingForce(pl) >= captureCrew(o) &&
          s.food >=
            siegeStores(o) * siegeGoal(o) +
              (dist(s.p, o.p) - 1) * stats(s).burn &&
          (guns.silent || stats(s).hp - s.members.length >= guns.damage)
        );
      }),
    );
    // Don't abandon a clear landing to chase a distant sighting.
    const hunting =
      !prize && enemy && dist(enemy.p, s.p) <= (invasion ? 3 : policy.pursuit);
    const relieving =
      rescue &&
      dist(rescue.p, s.p) <= stats(s).speed * 2 &&
      s.food >= (dist(rescue.p, s.p) - 1) * stats(s).burn;
    const target = relieving
      ? rescue
      : resupply
        ? home
        : hunting
          ? enemy
          : (prize ?? invasion ?? island);
    if (!target) {
      // Explore different sectors without reading uncharted island positions.
      const sector = s.id + Math.floor(g.turn / 8);
      const waypoint = cell(
        Math.floor((W * ((sector % 3) + 1)) / 4),
        Math.floor((H * (((sector + 1) % 4) + 1)) / 5),
      );
      let leg: number[] = [];
      for (const [q, path] of paths(g, s, canMove(s), clear))
        if (
          dist(q, waypoint) < dist(leg.at(-1) ?? s.p, waypoint) &&
          (!home ||
            path.length + dist(q, home.p) <= Math.floor(s.food / stats(s).burn))
        )
          leg = path;
      move(g, s, leg);
      continue;
    }
    let best: number[] = [];
    for (const [p, path] of paths(g, s, canMove(s), prize ? clear : undefined))
      if (dist(p, target.p) < dist(best.at(-1) ?? s.p, target.p)) best = path;
    move(g, s, best);
    if (!s.mp || dist(target.p, s.p) !== 1 || resupply || relieving) continue;
    if (hunting && s.food) {
      if (pl.accounts && pl.accounts.powder < powderFor(s)) continue;
      payPowder(pl, s);
      s.mp = 0;
      g.queue.push([s.id, guard(g, enemy).id]);
    } else if (target === invasion) {
      if (s.food >= siegeStores(invasion)) claim(g, s, invasion);
    } else if (
      island &&
      !hunting &&
      (prize || g.turn % policy.expansion === 0) &&
      pl.gold >= 120 &&
      pl.wood >= 35 &&
      pl.crew >= 10 &&
      bases.length < policy.settlements
    ) {
      claim(g, s, island);
      bases.push(island);
    }
  }
}
function resolveTurn(g: Game) {
  g.resolving = true;
  for (const s of g.ships) if (s.route) trade(g, s);
  automate(g, move);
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
  for (const o of g.ports) {
    if (o.owner < 0) continue;
    const guns = battery(o, g.turn);
    if (guns.silent) continue;
    const enemy = g.ships
      .filter(
        (s) =>
          s.owner !== o.owner &&
          !peaceful(g, s.owner, o.owner) &&
          dist(s.p, o.p) <= guns.range,
      )
      .sort((a, b) => dist(a.p, o.p) - dist(b.p, o.p) || a.id - b.id)[0];
    if (enemy) {
      const hit = shoreDamage(enemy, guns.damage);
      if (hit)
        log(
          g,
          o.name + " fired on " + enemy.name + " · " + hit + " hull damage.",
          o.owner,
          enemy.owner,
        );
    }
    if (o.breach) o.breach = Math.max(0, o.breach - guns.recovery);
  }
  trainFleets(g);
  weatherDamage(g);
  fish(g);
  // Preserve end-of-turn values before new supplies and dockyard repairs.
  for (const s of g.ships) {
    if (!g.players[s.owner].human) continue;
    (s.history ??= []).push(sample(s, g.turn));
    if (s.history.length > 29) s.history.shift();
  }
  for (const o of g.ports)
    if (o.owner >= 0) produce(g, o, (message) => log(g, message, o.owner));
  g.players.forEach((_, i) => studyTurn(g, i, (msg) => log(g, msg, i)));
  g.turn++;
  for (const p of g.players) p.done = false;
  season(g);
  g.players.forEach((_, i) => closeBooks(g, i));
  returnFleets(g, log.bind(null, g));
  for (const s of g.ships) {
    const dock = openPorts(g, s.owner).find((o) => dist(s.p, o.p) === 1);
    if (dock) refuel(s, dock);
    s.mp = stats(s).speed;
  }
  resolveSieges(g);
  expire(g, (msg, ...owners) => log(g, msg, ...owners));
  for (const o of g.ports)
    if (o.governor) govern(g, o, (msg) => log(g, msg, o.owner));
  forecast(g);
  migrate(g);
  discoveries(g);
  g.players.forEach((_, i) => dispatchTurn(g, i));
  // A fleet which used its last move can launch with the new turn's allowance.
  for (const s of [...g.ships])
    if (s.restock && !s.shuttle) dispatch(g, s, move);
  checkWin(g);
}
function encounter(g: Game, a: Fleet, b: Fleet) {
  g.duel = { ids: [a.id, b.id], fast: [], deadline: Date.now() + 45000 };
}
function checkAssignment(g: Game, w: Fleet) {
  if ((!has(w, "trade") && w.route) || (!warship(w) && w.escort)) cancel(g, w);
}
function award(g: Game, w: Fleet, l: Fleet, manual: boolean) {
  checkAssignment(g, w);
  const { gold, food, xp } = rewards(w, manual, g.players[w.owner]);
  advance(w, "hunt");
  g.players[w.owner].victories = (g.players[w.owner].victories ?? 0) + 1;
  for (const h of w.members) {
    h.xp += xp;
    (h.service ??= emptyService()).wins++;
  }
  g.players[w.owner].gold += gold;
  const excess = Math.max(0, w.food + food - stats(w).cap);
  w.food += food - excess;
  const home = openPorts(g, w.owner)[0];
  if (home) home.stock += excess;
  for (const s of [w, l]) {
    const port = besieging(g, s);
    if (port && (s === l || !warship(s)))
      finishSiege(g, port, "The landing party lost naval support.");
  }
  cancel(g, l);
  g.ships = g.ships.filter((s) => s.id !== l.id);
  syncNavies(g, w.owner);
  syncNavies(g, l.owner);
  reconcile(g);
  const title =
      w.name +
      " defeated " +
      l.name +
      " · " +
      w.members.length +
      " remained afloat",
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
function quick(g: Game, a: Fleet, b: Fleet, withdraw?: number) {
  const roll = rng(
    g.seed ^ Math.imul(a.id, 2654435761) ^ Math.imul(b.id, 2246822519) ^ g.turn,
  );
  const side =
    withdraw === undefined ? Number(roll() * 100 >= odds(a, b)) : 1 - withdraw;
  const ships = [a, b],
    w = ships[side],
    l = ships[1 - side];
  let loss =
    withdraw === undefined
      ? Math.min(stats(w).hp - 1, Math.round(rating(l) * (0.7 + roll())))
      : 0;
  const hp = ships.map((s) => s.members.map((h) => h.hp));
  const remaining = hp[side];
  for (let n = remaining.length - 1; n >= 0; n--) {
    const damage = Math.min(loss, remaining[n]);
    remaining[n] -= damage;
    loss -= damage;
  }
  hp[1 - side] = l.members.map((h) =>
    withdraw === undefined
      ? Math.max(0, h.hp - Math.ceil(0.6 * maxHull(h)))
      : Math.ceil(0.8 * h.hp),
  );
  settleBattle(g, ships, side, { hp, withdrew: withdraw !== undefined });
  award(g, w, l, false);
}
function duelOrder(g: Game, i: number, a: Order) {
  const d = g.duel!,
    side = d.ids.findIndex((id) => vessel(g, id)?.owner === i);
  requireRule(side !== -1, "Only combatants can give orders.");
  if (d.salvo) return gridTurn(g, side, a);
  if (!d.live) {
    if (a.type === "retreat") {
      requireRule(
        !g.practice && ports(g, i).length,
        "Withdrawal needs a home port.",
      );
      quick(g, vessel(g, d.ids[0])!, vessel(g, d.ids[1])!, side);
      nextEncounter(g);
      return;
    }
    if (a.type === "salvo") {
      const ships = d.ids.map((id) => vessel(g, id)!);
      const human = ships.map((s) => g.players[s.owner].human);
      d.salvo = startSalvo(ships, human);
      d.deadline = human.every(Boolean) ? Date.now() + 60000 : 0;
      return;
    }
    if (a.type === "fast") {
      if (!d.fast.includes(i)) d.fast.push(i);
      tick(g, 0);
      return;
    }
    requireRule(a.type === "manual");
    d.live = deploy(d.ids.map((id) => vessel(g, id)!));
    conditions(g, d.live);
    return;
  }
  command(d.live, side, a);
}
function gridTurn(g: Game, side: number, a?: Order) {
  const d = g.duel!,
    b = d.salvo!,
    turn = b.turn;
  const ships = d.ids.map((id) => vessel(g, id)!);
  const winner = playSalvo(
    b,
    ships.map((s) => g.players[s.owner].human),
    side,
    a,
  );
  if (winner !== undefined) return complete(g, ships, winner);
  if (d.deadline && turn !== b.turn) d.deadline = Date.now() + 35000;
  // The network and local clocks broadcast on a duel transition.
  if (!a) g.duel = { ...d };
}
export function tick(g: Game, dt: number) {
  const d = g.duel;
  if (!d) return;
  if (d.salvo) {
    if (d.deadline && Date.now() >= d.deadline) gridTurn(g, d.salvo.turn);
    return;
  }
  const ships = d.ids.map((id) => vessel(g, id)!);
  if (!d.live) {
    if (
      (d.deadline > 0 && Date.now() >= d.deadline) ||
      ships.every((s) => !g.players[s.owner].human || d.fast.includes(s.owner))
    ) {
      quick(g, ships[0], ships[1]);
      nextEncounter(g);
    }
    return;
  }
  const b = d.live;
  const side = simulate(b, ships, g.players, dt);
  sampleOdds(d, ships, side !== undefined);
  if (side === undefined) return;
  complete(g, ships, side);
}
function complete(g: Game, ships: Fleet[], side: number) {
  settleBattle(g, ships, side);
  const w = ships[side];
  award(g, w, ships[1 - side], true);
  nextEncounter(g);
}
