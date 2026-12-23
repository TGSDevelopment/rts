import {
  type Game,
  besieging,
  land,
  type Port,
  type Kind,
  fleet,
  ports,
  dist,
  has,
  stats,
  type Fleet,
} from "../core/world.js";
import {
  berth,
  canBuild,
  buildCost,
  recruitment,
  level,
} from "../islands/colony.js";
import { build, train, tuition, capitalLimit } from "../islands/production.js";
import { ironFor } from "../islands/economy.js";

const profiles = {
  easy: { expansion: 6, fleets: 4, pursuit: 4, minOdds: 0 },
  normal: { expansion: 4, fleets: 5, pursuit: 7, minOdds: 0 },
  hard: { expansion: 2, fleets: 7, pursuit: 9, minOdds: 35 },
};
export function rivalry(g: Game) {
  const goal = g.rules?.goal;
  return {
    ...profiles[g.rules?.difficulty ?? "normal"],
    settlements:
      goal === "empire" || goal === "score" || goal === "navy" ? 16 : 8,
    merchants: goal === "trade" ? 3 : 1,
  };
}

// Commit a single fast ship to a public report. Keep the rest of the navy
// on its existing duties and leave enough food for the voyage.
export function expedition(g: Game, i: number) {
  const d = g.discovery;
  const pl = g.players[i];
  if (!d || pl.gold < 120 || pl.wood < 35 || pl.crew < 10) return;
  const delay = { easy: 2, normal: 1, hard: 0 }[
    g.rules?.difficulty ?? "normal"
  ];
  if (g.turn < d.announced + delay) return;
  const island = land(g, d.p);
  if (!island || island.owner >= 0) return;
  const candidates = fleet(g, i)
    .filter(
      (s) =>
        s.mp &&
        !s.escort &&
        !s.route &&
        !besieging(g, s) &&
        !has(s, "trade") &&
        !has(s, "supply"),
    )
    .map((s) => {
      const { speed, burn } = stats(s);
      const distance = dist(s.p, d.p);
      return {
        s,
        distance,
        turns: Math.ceil(distance / speed),
        provisioned: s.food >= (distance - 1) * burn,
      };
    })
    .filter((v) => v.provisioned && v.turns <= d.until - g.turn + 1)
    .sort((a, b) => a.turns - b.turns || a.distance - b.distance);
  const ship = candidates.at(0)?.s;
  return ship && { ship, island };
}

// Use the same queues, ship costs, available berths and settler floor as human players.
export function equipRival(g: Game, i: number, bases: Port[]) {
  const plan = rivalry(g),
    player = g.players[i],
    navy = fleet(g, i);
  const orders = ports(g, i).flatMap((o) => o.yard ?? []);
  const required = orders.reduce((n, j) => n + j.crew, 0);
  const expert = g.rules?.difficulty === "hard";
  if (player.crew < Math.max(expert ? 55 : 30, required)) {
    const school = bases.find(
      (o) => !o.training?.length && (o.pop ?? 0) >= recruitment(o).crew + 10,
    );
    if (school && player.gold >= recruitment(school).gold) {
      const veterans =
        expert &&
        level(school, "barracks") &&
        player.crew >= required &&
        player.gold >= tuition(school, "veteran").gold + 250;
      train(g, school, veterans ? "veteran" : undefined);
    }
  }
  const merchants =
    navy.filter((s) => has(s, "trade")).length +
    orders.filter((j) => j.kinds?.includes("trade")).length;
  const linked = bases.filter((o) =>
    bases.some((other) => o !== other && dist(o.p, other.p) <= 32),
  );
  const trader = merchants < plan.merchants && linked.length > 0;
  const limit = plan.fleets + (linked.length ? plan.merchants - 1 : 0);
  if (navy.length + orders.length >= limit) return;
  const yard = (trader ? linked : bases).find(
    (o) => !o.yard?.length && berth(g, o) !== undefined,
  );
  if (!yard) return;
  const needsTender =
    navy.some((s) => s.food < stats(s).burn) &&
    !navy.some((s) => has(s, "supply")) &&
    !orders.some((j) => j.kinds?.includes("supply"));
  const scout =
    g.rules?.goal === "navy" &&
    !navy.some((s) => has(s, "scout")) &&
    !orders.some((j) => j.kinds?.includes("scout"));
  const designs: Kind[] = needsTender
    ? ["supply"]
    : trader
      ? ["trade"]
      : scout
        ? ["scout"]
        : expert || g.rules?.goal === "navy"
          ? ["line", "frigate", "brig", "scout"]
          : ["brig", "scout"];
  for (const kind of designs) {
    const cost = buildCost(i, [kind]);
    if (
      !canBuild(yard, kind) ||
      capitalLimit(g, i, [kind]) ||
      player.gold < cost.gold + 40 ||
      player.wood < cost.wood ||
      (player.accounts && player.accounts.iron < ironFor(player, [kind]))
    )
      continue;
    build(g, yard, kind);
    return;
  }
}

// Reassign an idle tender to the nearest stranded ship. The ordinary shuttle
// handles loading, travel, a moving destination and the tender's own return stores.
export function aidRival(g: Game, s: Fleet) {
  if (s.shuttle && s.shuttle.leg !== "wait") return;
  const target = fleet(g, s.owner)
    .filter(
      (v) =>
        v !== s &&
        !v.shuttle &&
        !has(v, "supply") &&
        v.food < stats(v).burn &&
        !g.ships.some((t) => t !== s && t.shuttle?.target === v.id),
    )
    .sort((a, b) => dist(a.p, s.p) - dist(b.p, s.p))[0];
  if (!target) {
    delete s.shuttle;
    delete s.restock;
    return;
  }
  s.shuttle = { target: target.id, leg: "wait" };
  s.restock = 20;
}
