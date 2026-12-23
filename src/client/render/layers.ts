import {
  type Game,
  type Fleet,
  type Port,
  type Pos,
  type Storm,
  stats,
  factions,
} from "../../game/core/world.js";
import { treaty } from "../../game/diplomacy/diplomacy.js";
import { exposure, warning } from "../../game/environment/weather.js";
import { portIncome } from "../../game/islands/colony.js";
import { battery } from "../../game/islands/strategy.js";
import { network } from "../../game/islands/production.js";
import { supplyColor } from "../ui/widgets/resources.js";

export type Layer =
  | ""
  | "supplyLayer"
  | "pactLayer"
  | "outputLayer"
  | "powerLayer"
  | "weatherLayer";
type Mark = {
  label: string;
  detail: string;
  color: string;
  health?: number;
};
const own = "#8debd5",
  rival = "#ff9880",
  gold = "#ffda87";

export function accord(g: Game, i: number) {
  const pact = g.pacts?.find(
    (v) => v.until > g.turn && (v.from === i || v.to === i),
  );
  if (!pact) return "No pact";
  const name =
    factions[pact.from === i ? pact.to : pact.from].name.split(" ")[0];
  if (pact.pending) return name + " offer";
  return (
    name + (pact.trade ? " pact " : " truce ") + (pact.until - g.turn) + "t"
  );
}
function relations(g: Game, i: number, j: number): Mark | undefined {
  if (i === j) return;
  const pact = treaty(g, i, j);
  if (!pact)
    return {
      label: factions[j].name.split(" ")[0] + " · Rival",
      detail: "No truce",
      color: rival,
    };
  const kind = pact.trade ? "Trade pact" : "Truce";
  if (pact.pending)
    return {
      label: "Rival · offer",
      detail:
        kind +
        (pact.from === i ? " offered" : " requested") +
        " · No truce yet",
      color: rival,
    };
  return {
    label: (pact.trade ? "Pact " : "Truce ") + (pact.until - g.turn) + "t",
    detail: kind + " through turn " + (pact.until - 1),
    color: pact.trade ? gold : "#a5d8ff",
  };
}
function strength(g: Game, v: Fleet | Port, i: number): Mark {
  const color = v.owner === i ? own : rival;
  if ("members" in v) {
    const k = stats(v);
    return {
      label: String(k.power),
      color,
      health: k.hp / k.max,
      detail: "Power " + k.power + " · Hull " + k.hp + "/" + k.max,
    };
  }
  const b = battery(v, g.turn);
  return {
    label: "B " + b.strength,
    color,
    health: b.strength / b.max,
    detail: b.silent
      ? "Guns silenced"
      : "Range " + b.range + " · Damage " + b.damage,
  };
}
function production(o: Port): Mark {
  const y = portIncome(o);
  return {
    label: [y.gold, y.wood, y.food].join(" · "),
    detail:
      "Per turn · " +
      y.gold +
      " gold · " +
      y.wood +
      " timber · " +
      y.food +
      " stores after upkeep" +
      (o.siege ? " · Siege holds gold and timber" : ""),
    color: o.siege || y.food < 0 ? rival : gold,
  };
}

// Use only the captain's filtered snapshot. A remembered port is never live intelligence.
export function layerMark(
  layer: Layer,
  g: Game,
  i: number,
  v: Fleet | Port,
): Mark | undefined {
  if (!layer || v.owner < 0 || ("seen" in v && v.seen)) return;
  if (layer === "pactLayer") return relations(g, i, v.owner);
  if (layer === "powerLayer") return strength(g, v, i);
  if (v.owner !== i) return;
  if ("members" in v)
    return layer === "weatherLayer" ? fleetWeather(g, v) : undefined;
  if (layer === "outputLayer") return production(v);
  if (layer === "supplyLayer") return supply(g, v);
}
function fleetWeather(g: Game, v: Fleet) {
  const alert = exposure(g, v);
  if (alert)
    return {
      label: (alert.next ? "Next " : "Now ") + alert.risk,
      color: alert.next ? gold : rival,
      detail: warning(g, v),
    };
  return;
}
function supply(g: Game, v: Port) {
  const score = network(g, v).score;
  return {
    label: v.siege ? "×" : String(score),
    color: v.siege ? "#fff" : supplyColor(score, true),
    detail: v.siege ? "Supply suspended" : "Supply " + score + "/100",
  };
}

export function drawMark(
  c: CanvasRenderingContext2D,
  mark: Mark | undefined,
  p: Pos,
  overview: boolean,
) {
  if (!mark) return;
  const { x, y } = p;
  c.save();
  c.fillStyle = "#1b1511";
  c.strokeStyle = mark.color;
  c.lineWidth = 1.4;
  if (overview) {
    c.beginPath();
    c.arc(x, y, 6, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 3;
    c.stroke();
  } else {
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold 12px Inter";
    const w = Math.max(30, c.measureText(mark.label).width + 15);
    c.beginPath();
    c.roundRect(x - w / 2, y - 11, w, 22, 5);
    c.fill();
    c.stroke();
    c.fillStyle = mark.color;
    c.fillText(mark.label, x, y);
    if (mark.health !== undefined) {
      c.fillStyle = "#211510";
      c.fillRect(x - w / 2, y + 11, w, 5);
      c.fillStyle = mark.color;
      c.fillRect(x - w / 2 + 1, y + 12, (w - 2) * mark.health, 3);
    }
  }
  c.restore();
}

// The brewing forecast starts at the current eye. Draw only remaining moves.
export function trackAhead(b: Storm, turn: number) {
  const start = Math.max(b.starts, turn);
  return (
    b.track
      ?.slice(start - b.starts + 1)
      .map((p, j) => ({ p, turn: start + j + 1 })) ?? []
  );
}
export function drawCourse(
  c: CanvasRenderingContext2D,
  b: Storm,
  turn: number,
  project: (p: number) => Pos,
  mini = false,
) {
  let from = project(b.p);
  c.save();
  for (const step of trackAhead(b, turn)) {
    const to = project(step.p);
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x, to.y);
    c.strokeStyle = "#372112";
    c.lineWidth = mini ? 4 : 5;
    c.stroke();
    c.strokeStyle = gold;
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.arc(to.x, to.y, mini ? 3 : 5, 0, Math.PI * 2);
    c.fillStyle = "#402411";
    c.fill();
    c.stroke();
    if (!mini && Math.hypot(to.x - from.x, to.y - from.y) > 42) {
      c.fillStyle = "#402411";
      c.fillRect(to.x - 15, to.y - 26, 30, 17);
      c.font = "bold 10px Inter";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = gold;
      c.fillText("T" + step.turn, to.x, to.y - 17);
    }
    from = to;
  }
  c.restore();
}
