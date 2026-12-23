import { syncNavies } from "../fleet/navies.js";
import {
  type Game,
  type Player,
  type Course,
  type Port,
  type Project,
  type Kind,
  LIMIT,
  dist,
  hull,
  launch,
  register,
  specs,
  stats,
  vessel,
  ports,
  fleet,
  type Order,
} from "../core/world.js";
import {
  berth,
  buildCost,
  canBuild,
  efficiency,
  level,
  rank,
  recruitment,
} from "./colony.js";

import { tier } from "../fleet/research.js";
import { focusOf } from "./strategy.js";
import { ironFor } from "./economy.js";
export const capacity = 5;
export const hullWork: Record<Kind, number> = {
  scout: 16,
  trade: 24,
  supply: 30,
  brig: 36,
  frigate: 70,
  line: 120,
};
export const workFor = (list: Kind[]) =>
  list.reduce((n, k) => n + hullWork[k], 0);
export const schools = {
  pressed: {
    name: "Pressed sailors",
    work: 8,
    cost: 0.5,
    tier: 0,
    strength: 0,
  },
  veteran: { name: "Veteran sailors", work: 40, cost: 2, tier: 1, strength: 0 },
  marine: { name: "Marines", work: 32, cost: 1.5, tier: 2, strength: 2 },
  elite: { name: "Elite marines", work: 48, cost: 2, tier: 3, strength: 3 },
} as const;
export function tuition(o: Port, course: Course) {
  const r = recruitment(o);
  return {
    ...schools[course],
    crew: r.crew,
    gold: Math.ceil(r.gold * schools[course].cost),
  };
}
const strength = (j: Project) =>
  j.course ? schools[j.course].strength * j.crew : 0;
export const landingForce = (p: Player) => p.crew + (p.landing ?? 0);
export const projectName = (job: Project) =>
  job.course
    ? job.crew + " " + schools[job.course].name.toLowerCase()
    : (job.kinds?.map((k) => specs[k].name).join(" + ") ??
      job.crew + " sailors");
export function network(g: Game, o: Port) {
  const inbound = (o.imports ?? []).filter(
    (d) => g.turn - d.turn < 5 && d.cargo > 0,
  );
  const partners = new Set(inbound.map((d) => d.from)).size;
  const cargo = inbound.reduce((n, d) => n + d.cargo, 0);
  // A self-sufficient port can reach Stable on its own. Empty routes give nothing.
  const reserve = Math.min(50, Math.floor(o.stock / 2));
  const score = o.siege
    ? 0
    : reserve +
      Math.min(30, Math.floor(cargo * 0.6)) +
      Math.min(20, partners * 10);
  const band = Math.min(4, Math.floor(score / 20));
  return {
    score,
    partners,
    cargo,
    reserve,
    bonus: [-4, -2, 0, 2, 4][band],
    label: o.siege
      ? "Under siege"
      : [
          "Isolated",
          "Undersupplied",
          "Stable",
          "Well supplied",
          "Commercial hub",
        ][band],
  };
}
export function productivity(g: Game, o: Port) {
  const base = 8 + 2 * rank(o),
    supply = network(g, o);
  const labor = Math.round(30 * (1 - efficiency(o).workforce));
  const mood = (o.happy ?? 60) < 40 ? 15 : 0;
  const pace = { standard: 1, fast: 2, epic: 0.75, marathon: 0.5 }[
    g.rules?.pace ?? "standard"
  ];
  const advances = {
    yard:
      2 * tier(g.players[o.owner], "engineering") +
      (o.level === 2 && g.players[o.owner].research?.doctrine === "line"
        ? 4
        : 0),
    training: 3 * tier(g.players[o.owner], "military"),
  };
  const rate = (facility: number) =>
    o.siege
      ? 0
      : Math.max(
          1,
          Math.round(
            ((base + supply.bonus + facility) * (100 - labor - mood) * pace) /
              100,
          ),
        );
  return {
    base,
    supply,
    labor,
    mood,
    advances,
    pace,
    yard: rate(
      2 * level(o, "drydock") + (focusOf(o)?.yard ?? 0) + advances.yard,
    ),
    training: rate(
      3 * level(o, "barracks") +
        (focusOf(o)?.training ?? 0) +
        advances.training,
    ),
  };
}
export type Lane = "yard" | "training";
export function estimate(g: Game, o: Port, lane: Lane, work: number) {
  const rate = productivity(g, o)[lane];
  if (!rate) return "Suspended";
  const turns = (o[lane] ?? []).reduce(
    (t, j) => t + Math.max(1, Math.ceil((j.work - j.progress) / rate)),
    Math.ceil(work / rate),
  );
  return "~" + turns + (turns === 1 ? " turn" : " turns");
}
function put(
  g: Game,
  o: Port,
  lane: Lane,
  order: Omit<Project, "id" | "progress">,
) {
  const p = g.players[o.owner];
  if (o.siege) throw Error("The harbor is under siege.");
  if ((o[lane]?.length ?? 0) >= capacity) throw Error("Queue full.");
  if (p.gold < order.gold || p.wood < order.wood)
    throw Error("Insufficient gold or timber.");
  if (p.accounts) {
    const iron = ironFor(p, order.kinds ?? []);
    if (p.accounts.iron < iron)
      throw Error("Insufficient iron. Buy a shipment at the Admiralty.");
    order.iron = iron;
    p.accounts.iron -= iron;
  }
  p.gold -= order.gold;
  p.wood -= order.wood;
  const id = (o.lastJob = (o.lastJob ?? 0) + 1);
  (o[lane] ??= []).push({ ...order, id, progress: 0 });
}
function capitalAfloat(g: Game, i: number) {
  const ships = [
    ...fleet(g, i),
    ...(g.players[i].recovery ?? []).map((job) => job.fleet),
  ];
  return ships.some((s) => s.members.some((h) => h.kind === "line"));
}
export function capitalLimit(g: Game, i: number, kinds: Kind[]) {
  const count = kinds.filter((k) => k === "line").length;
  return (
    count > 1 ||
    (count === 1 &&
      (capitalAfloat(g, i) ||
        ports(g, i).some((o) =>
          o.yard?.some((j) => j.kinds?.includes("line")),
        )))
  );
}
export function build(
  g: Game,
  o: Port,
  k: Kind,
  escorts: Kind[] = [],
  fleet?: number,
) {
  if (!Array.isArray(escorts) || escorts.length >= LIMIT)
    throw Error("Five ships per fleet.");
  const kinds = [k, ...escorts];
  if (!kinds.every((v) => canBuild(o, v)))
    throw Error("This port cannot build that design yet.");
  if (capitalLimit(g, o.owner, kinds))
    throw Error("Only one ship of the line can be commissioned at a time.");
  const cost = buildCost(o.owner, kinds);
  put(g, o, "yard", { ...cost, kinds, fleet, work: workFor(kinds) });
}
export function train(g: Game, o: Port, course?: Course) {
  if (
    course !== undefined &&
    (typeof course !== "string" || !Object.hasOwn(schools, course))
  )
    throw Error("Unknown training course.");
  const r = course
    ? tuition(o, course)
    : { ...recruitment(o), work: 20, tier: 0 };
  if (level(o, "barracks") < r.tier) throw Error("Upgrade the barracks first.");
  if (course === "pressed" && (o.happy ?? 60) < 40)
    throw Error("The settlement is too unhappy for a press gang.");
  if ((o.pop ?? 0) < r.crew + 10)
    throw Error("Too few settlers to recruit. Let the population grow.");
  put(g, o, "training", {
    course,
    crew: r.crew,
    gold: r.gold,
    wood: 0,
    work: r.work,
  });
  if (course === "pressed") o.happy = (o.happy ?? 60) - 15;
  o.pop! -= r.crew;
  o.drafted = g.turn;
}
export function refund(j: Project) {
  const remaining = (j.work - j.progress) / j.work;
  return {
    gold: Math.floor(j.gold * remaining),
    iron: Math.floor((j.iron ?? 0) * remaining),
    wood: Math.floor(j.wood * remaining),
  };
}
export function manage(g: Game, o: Port, id: number, action: string) {
  const p = g.players[o.owner];
  const lane = o.yard?.some((j) => j.id === id) ? "yard" : "training";
  const list = o[lane] ?? [],
    idx = list.findIndex((j) => j.id === id),
    job = list[idx];
  if (!job) throw Error("This order has already left the queue.");
  if (action === "rush") {
    if (
      idx !== 0 ||
      job.progress >= job.work ||
      o.overtime === g.turn ||
      p.gold < 50 ||
      o.stock < 15
    )
      throw Error(
        "Overtime requires 50 gold and 15 stores, once per port per turn.",
      );
    p.gold -= 50;
    o.stock -= 15;
    o.overtime = g.turn;
    job.progress = Math.min(job.work, job.progress + productivity(g, o)[lane]);
    return;
  }
  list.splice(idx, 1);
  if (action === "priority") {
    list.unshift(job);
    return;
  }
  const cost = refund(job);
  p.gold += cost.gold;
  p.wood += cost.wood;
  if (p.accounts) p.accounts.iron += cost.iron;
  if (!job.kinds) o.pop! += job.crew;
}
export function captureYard(o: Port) {
  // Trainees return to the local population. Hulls lose a quarter of completed work.
  for (const j of o.training ?? []) o.pop! += j.crew;
  for (const j of o.yard ?? []) {
    j.progress = Math.floor(j.progress * 0.75);
    delete j.fleet;
  }
  delete o.governor;
  delete o.training;
  delete o.imports;
}
function destination(g: Game, o: Port, j: Project) {
  const s = vessel(g, j.fleet);
  return s &&
    s.owner === o.owner &&
    dist(s.p, o.p) === 1 &&
    s.members.length < LIMIT &&
    !s.route &&
    !s.escort &&
    !s.shuttle &&
    !s.restock &&
    !s.explore &&
    !g.ships.some((v) => v.shuttle?.target === s.id) &&
    !g.ports.some((v) => v.siege?.fleet === s.id)
    ? s
    : undefined;
}
export function waiting(g: Game, o: Port, j: Project) {
  if (!j.kinds || j.progress < j.work) return "";
  if (j.kinds.includes("line") && capitalAfloat(g, o.owner))
    return "Ship of the line already committed";
  const short = j.crew - g.players[o.owner].crew;
  if (short > 0) return "Needs " + short + " more crew";
  if (!destination(g, o, j) && berth(g, o) === undefined)
    return "Clear a berth";
  return "";
}
export function produce(g: Game, o: Port, report: (message: string) => void) {
  if (o.imports) o.imports = o.imports.filter((d) => g.turn - d.turn < 5);
  if (o.siege) return;
  const rate = productivity(g, o),
    p = g.players[o.owner];
  // Training resolves first, so a graduating class can man a hull this turn.
  for (const lane of ["training", "yard"] as const) {
    const list = o[lane],
      job = list?.[0];
    if (!list || !job) continue;
    job.progress = Math.min(job.work, job.progress + rate[lane]);
    if (job.progress < job.work) continue;
    if (!job.kinds) {
      const troops = strength(job);
      if (troops) p.landing = (p.landing ?? 0) + troops;
      else {
        p.crew += job.crew;
        if (job.course === "veteran") p.veterans = (p.veterans ?? 0) + job.crew;
      }
      report(
        o.name +
          " trained " +
          projectName(job) +
          (troops ? " for " + troops + " landing strength." : "."),
      );
    } else {
      if (waiting(g, o, job)) continue;
      const dest = destination(g, o, job);
      const [first, ...others] = job.kinds;
      const experienced = Math.min(p.veterans ?? 0, job.crew);
      if (experienced) p.veterans! -= experienced;
      p.crew -= job.crew;
      if (dest) {
        dest.members.push(register(g, hull(first)));
        syncNavies(g, dest.owner);
        dest.food += specs[first].cap;
        dest.mp = Math.min(dest.mp, stats(dest).speed);
      }
      const ship =
        dest ?? launch(g, o.owner, berth(g, o)!, first, undefined, others);
      if (experienced) {
        const bonus = Math.floor((60 * experienced) / job.crew);
        for (const h of ship.members.slice(-job.kinds.length)) h.xp += bonus;
      }
      report(
        o.name +
          " commissioned " +
          projectName(job) +
          " into " +
          ship.name +
          ".",
      );
    }
    list.shift();
  }
}

// Targets are empire-wide. Include pending jobs before the next governor acts.
export function appoint(o: Port, a: Order) {
  if (a.enabled === false) {
    delete o.governor;
    return;
  }
  const { reserve, kind, quota, floor } = a;
  if (
    typeof reserve !== "number" ||
    !Number.isInteger(reserve) ||
    reserve < 0 ||
    reserve > 500 ||
    typeof floor !== "number" ||
    !Number.isInteger(floor) ||
    floor < 0 ||
    floor > 5000 ||
    typeof quota !== "number" ||
    !Number.isInteger(quota) ||
    quota < 0 ||
    quota > 30 ||
    !kind ||
    !canBuild(o, kind) ||
    (!quota && !reserve)
  )
    throw Error(
      "Choose a valid reserve or ship target and an unlocked design.",
    );
  o.governor = { reserve, kind, quota, floor };
}
export function govern(g: Game, o: Port, report: (text: string) => void) {
  const policy = o.governor;
  if (!policy || o.siege) return;
  const i = o.owner,
    p = g.players[i],
    { reserve, kind, quota, floor } = policy;
  const local = ports(g, i);
  const ordered = local.flatMap((port) => port.yard ?? []);
  const graduating = local
    .flatMap((port) => port.training ?? [])
    .filter((j) => !strength(j))
    .reduce((n, j) => n + j.crew, 0);
  const committed = ordered.reduce((n, j) => n + j.crew, 0);
  const afloat = fleet(g, i)
    .flatMap((v) => v.members)
    .filter((h) => h.kind === kind).length;
  const underway = ordered
    .flatMap((j) => j.kinds ?? [])
    .filter((k) => k === kind).length;
  const needShip =
    afloat + underway < quota &&
    canBuild(o, kind) &&
    !o.yard?.length &&
    !capitalLimit(g, i, [kind]);
  const cost = buildCost(i, [kind]);
  const r = recruitment(o);
  if (
    reserve &&
    p.crew + graduating < reserve + committed + (needShip ? cost.crew : 0) &&
    !o.training?.length &&
    (o.pop ?? 0) >= r.crew + 20 &&
    p.gold >= floor + r.gold
  ) {
    train(g, o);
    report(o.name + " · Governor enrolled " + r.crew + " sailors.");
  }
  if (
    needShip &&
    p.gold >= floor + cost.gold &&
    p.wood >= cost.wood &&
    (!p.accounts || p.accounts.iron >= ironFor(p, [kind]))
  ) {
    build(g, o, kind);
    report(o.name + " · Governor ordered a " + specs[kind].name + ".");
  }
}
