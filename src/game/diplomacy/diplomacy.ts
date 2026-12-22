import {
  type Game,
  type Order,
  openPorts,
  ports,
  fleet,
  factions,
} from "../core/world.js";
export type Pact = {
  from: number;
  to: number;
  trade: boolean;
  until: number;
  pending: boolean;
};
export function treaty(g: Game, i: number, j: number) {
  return g.pacts?.find(
    (v) =>
      v.until > g.turn &&
      ((v.from === i && v.to === j) || (v.from === j && v.to === i)),
  );
}
export const peaceful = (g: Game, i: number, j: number) =>
  treaty(g, i, j)?.pending === false;
export const occupied = (g: Game, i: number) =>
  g.pacts?.some((v) => v.until > g.turn && (v.from === i || v.to === i));
export const treatyCost = (trade: boolean) => (trade ? 150 : 90);
export function negotiations(
  g: Game,
  i: number,
  a: Order,
  report: (text: string, ...owners: number[]) => void,
) {
  const j = a.target!;
  if (!Number.isInteger(j) || !g.players[j] || i === j)
    throw Error("Choose another faction.");
  const current = treaty(g, i, j);
  const both = [i, j];
  const pair = factions[i].name + " and " + factions[j].name;
  if (a.type === "refuse") {
    if (!current?.pending) throw Error("No open proposal.");
    g.pacts = g.pacts!.filter((v) => v !== current);
    report(pair + " closed negotiations.", i, j);
    return;
  }
  if (both.some((s) => !ports(g, s).length && !fleet(g, s).length))
    throw Error("The faction has been eliminated.");
  if (
    g.ports.some(
      (o) =>
        o.siege && both.includes(o.owner) && both.includes(o.siege.attacker),
    )
  )
    throw Error("End the siege before negotiating.");
  let pact: Pact;
  if (a.type === "treaty") {
    if (typeof a.enabled !== "boolean" || both.some((s) => occupied(g, s)))
      throw Error("Each faction can negotiate or hold one pact at a time.");
    pact = {
      from: i,
      to: j,
      trade: a.enabled,
      pending: true,
      until: g.turn + 3,
    };
  } else {
    if (!current?.pending || current.to !== i)
      throw Error("No invitation to accept.");
    pact = current;
  }
  if (pact.trade && both.some((s) => !openPorts(g, s).length))
    throw Error("Both parties need an open harbor.");
  const price = treatyCost(pact.trade);
  if (g.players[pact.from].gold < price)
    throw Error("The proposer cannot cover the treaty payment.");
  if (!current) (g.pacts ??= []).push(pact);
  if (!current && g.players[j].human) {
    report(
      factions[i].name +
        " offered " +
        factions[j].name +
        (pact.trade ? " a trade pact." : " a truce."),
      i,
      j,
    );
    return;
  }
  g.players[pact.from].gold -= price;
  g.players[pact.to].gold += price;
  pact.until = g.turn + 6;
  pact.pending = false;
  report(
    pair +
      " signed a " +
      (pact.trade ? "commercial pact" : "truce") +
      " through turn " +
      (pact.until - 1) +
      ".",
    i,
    j,
  );
}
export function dividend(g: Game, i: number, cargo: number) {
  if (cargo <= 0) return 0;
  const pact = g.pacts?.find(
    (v) =>
      !v.pending && v.until > g.turn && v.trade && (v.from === i || v.to === i),
  );
  if (!pact) return 0;
  const partner = i === pact.from ? pact.to : pact.from;
  // Public port counts remain available even beyond fog. No private port details are exposed.
  return (g.sight?.counts[partner] ?? ports(g, partner).length) ? 20 : 0;
}
export function expire(
  g: Game,
  report: (text: string, ...owners: number[]) => void,
) {
  if (!g.pacts) return;
  g.pacts = g.pacts.filter((v) => {
    if (
      v.until > g.turn &&
      [v.from, v.to].every((i) => ports(g, i).length || fleet(g, i).length)
    )
      return true;
    report(
      factions[v.from].name +
        " and " +
        factions[v.to].name +
        (v.pending ? " let their offer lapse." : " are no longer at peace."),
      v.from,
      v.to,
    );
    return false;
  });
}
