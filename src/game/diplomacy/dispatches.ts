import {
  type Game,
  type Port,
  openPorts,
  land,
  rng,
  weatherAt,
} from "../core/world.js";

export type Dispatch = {
  kind: keyof typeof news;
  port: number;
  opened: number;
  due: number;
  funded?: boolean;
};
export const news = {
  wreck: {
    title: "Lanterns beyond the reef",
    story:
      "A watchman has counted three lanterns on the reef since the weather turned. A pilot offers to take a longboat out at dawn.",
    project: "Send the pilot",
    cost: 40,
    condition: "Keep 30 stores on hand for the rescue party.",
    reward: "18 trained sailors",
    relief: "Sell the salvage rights",
    gold: 25,
    success:
      "The pilot brought eighteen sailors home. They have signed on with the fleet.",
  },
  apprentices: {
    title: "The shipwright’s petition",
    story:
      "An old master has brought his apprentices to the slipping ways. He offers to train them on the hulls under construction, if the colony can house them.",
    project: "Sponsor the apprentices",
    cost: 60,
    condition: "Keep 30 settlers at the port.",
    reward: "50 timber",
    relief: "Auction the spare tools",
    gold: 20,
    success: "The apprentices delivered their first load of seasoned frames.",
  },
  convoy: {
    title: "A merchant’s wager",
    story:
      "A factor has wagered that the next convoy will never make harbor. The merchants ask you to guarantee the cargo.",
    project: "Insure the convoy",
    cost: 50,
    condition: "Deliver cargo here after accepting, before the deadline.",
    reward: "165 gold",
    relief: "Collect the harbor fees",
    gold: 30,
    success: "The convoy tied up before the deadline. The factor paid in full.",
  },
  sick: {
    title: "An empty infirmary",
    story:
      "The surgeon reports that fever has emptied half the market stalls. He has a plan for a clean water cistern if the council can feed the workers.",
    project: "Fund the cistern",
    cost: 45,
    condition: "Keep at least 25 stores in the port.",
    reward: "15 settlers and +15 happiness",
    relief: "Lease the building",
    gold: 15,
    success:
      "Fresh water flows through the lower town. Families are returning to their homes.",
  },
  survey: {
    title: "Soundings in the shallows",
    story:
      "A retired navigator claims a shoal off the island hides a second anchorage. The pilots want three days at sea to check his charts.",
    project: "Commission a survey",
    cost: 35,
    condition: "Keep this harbor open.",
    reward: "90 gold and 15 timber",
    relief: "Sell the old charts",
    gold: 20,
    success:
      "The pilots found the channel and a cache of timber. Traders paid for copies of the chart.",
  },
};
export function ready(o: Port, d: Dispatch) {
  if (o.siege) return false;
  switch (d.kind) {
    case "apprentices":
      return (o.pop ?? 0) >= 30;
    case "convoy":
      return (
        o.imports?.some((v) => v.turn >= d.due - 3 && v.cargo > 0) ?? false
      );
    case "wreck":
      return o.stock >= 30;
    case "sick":
      return o.stock >= 25;
    default:
      return true;
  }
}
function note(g: Game, i: number, text: string) {
  const p = g.players[i];
  (p.chronicle ??= []).unshift({ turn: g.turn, text });
  if (p.chronicle.length > 100) p.chronicle.pop();
}
export function respond(g: Game, i: number, id: number, project: boolean) {
  const p = g.players[i],
    d = p.dispatch;
  if (!d || d.opened !== id || d.funded)
    throw Error("That dispatch is closed.");
  const o = land(g, d.port);
  if (!o || o.owner !== i || o.siege) throw Error("The harbor is closed.");
  const n = news[d.kind];
  if (project) {
    if (p.gold < n.cost) throw Error("Insufficient gold.");
    p.gold -= n.cost;
    d.funded = true;
    d.due = g.turn + 3;
    note(g, i, o.name + " · " + n.project + " (−" + n.cost + " gold).");
  } else {
    p.gold += n.gold;
    delete p.dispatch;
    note(g, i, o.name + " · " + n.relief + " (+" + n.gold + " gold).");
  }
}
function settle(g: Game, i: number, o: Port, d: Dispatch) {
  const p = g.players[i],
    n = news[d.kind];
  if (!d.funded) return n.title + " expired without an answer.";
  if (!ready(o, d)) return n.title + " failed. " + n.condition;
  switch (d.kind) {
    case "wreck":
      p.crew += 18;
      break;
    case "apprentices":
      p.wood += 50;
      break;
    case "convoy":
      p.gold += 165;
      break;
    case "sick":
      o.pop = (o.pop ?? 0) + 15;
      o.happy = Math.min(100, (o.happy ?? 0) + 15);
      break;
    case "survey":
      p.gold += 90;
      p.wood += 15;
      break;
  }
  return n.success + " Received " + n.reward + ".";
}
export function dispatchTurn(g: Game, i: number) {
  const p = g.players[i],
    d = p.dispatch;
  if (g.rules?.events !== "on") return;
  if (d) {
    const o = land(g, d.port);
    if (!o || o.owner !== i || d.due <= g.turn) {
      const outcome =
        o && o.owner === i
          ? settle(g, i, o, d)
          : news[d.kind].title + " ended when the colony fell.";
      note(g, i, (o?.name ?? "Lost harbor") + " · " + outcome);
      delete p.dispatch;
    }
    return;
  }
  if ((g.turn - 4) % 7 !== 0) return;
  const ports = openPorts(g, i);
  if (!ports.length) return;
  const random = rng(g.seed ^ Math.imul(g.turn, 953) ^ i);
  const o = ports[Math.floor(random() * ports.length)];
  const kind = weatherAt(g, o.p)
    ? "wreck"
    : o.stock < 25 || (o.happy ?? 60) < 45
      ? "sick"
      : o.imports?.length
        ? "convoy"
        : o.yard?.length
          ? "apprentices"
          : "survey";
  p.dispatch = { kind, port: o.p, opened: g.turn, due: g.turn + 4 };
  if (!p.human) respond(g, i, g.turn, p.gold >= 200 && kind !== "convoy");
}
