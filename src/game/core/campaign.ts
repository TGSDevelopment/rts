import { type Game, ports } from "./world.js";

export const options = {
  difficulty: { easy: "Cadet", normal: "Captain", hard: "Admiral" },
  economy: { standard: "Standard", advanced: "Iron, powder & wages" },
  events: { on: "Enabled", off: "Disabled" },
  goal: {
    ports: "Hold 8 ports",
    empire: "Hold 16 ports",
    trade: "Deliver 1,000 stores",
    navy: "Win 12 naval battles",
    score: "Highest score after 60 turns",
  },
  pace: {
    standard: "Standard",
    fast: "Fast · 2× work",
    epic: "Epic · 75% work",
    marathon: "Marathon · 50% work",
  },
  weather: {
    normal: "Normal",
    calm: "No storms",
    rare: "Rare",
    severe: "Severe",
  },
  density: { normal: "Standard", sparse: "Scattered", dense: "Dense" },
  resources: {
    normal: "Standard",
    scarce: "Scarce · 75%",
    rich: "Abundant · 150%",
  },
};
export type Rules = { [K in keyof typeof options]: keyof (typeof options)[K] };
export const defaults: Rules = {
  difficulty: "normal",
  economy: "standard",
  events: "on",
  goal: "ports",
  pace: "standard",
  weather: "normal",
  density: "normal",
  resources: "normal",
};
export function settings(input: unknown) {
  const result = { ...defaults };
  if (input && typeof input === "object") {
    for (const key of Object.keys(options) as (keyof Rules)[]) {
      const v = (input as Record<string, unknown>)[key];
      if (typeof v === "string" && Object.hasOwn(options[key], v))
        Object.assign(result, { [key]: v });
    }
  }
  return result;
}
export const chooseSeed = (value: unknown, fallback: number) =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= 0xffffffff
    ? value
    : fallback;
export function objective(g: Game) {
  const key = g.rules?.goal ?? "ports";
  const target = { ports: 8, empire: 16, trade: 1000, navy: 12, score: 0 }[key];
  const label = options.goal[key];
  const note =
    key === "score"
      ? "100 per port, 30 per naval victory and 1 per 10 stores delivered. Ties continue until broken."
      : key === "trade"
        ? "Only cargo delivered by a merchant counts."
        : "";
  return { key, target, label, note };
}
export function standings(g: Game) {
  if (g.standings) return g.standings;
  const key = objective(g).key;
  return g.players.map((player, i) => {
    const n = g.sight?.counts[i] ?? ports(g, i).length;
    const delivered = player.delivered ?? 0,
      wins = player.victories ?? 0;
    if (key === "trade") return delivered;
    if (key === "navy") return wins;
    if (key === "score")
      return n * 100 + wins * 30 + Math.floor(delivered / 10);
    return n;
  });
}
export function campaignWinner(g: Game, alive: number[]) {
  if (alive.length <= 1) return alive[0];
  const { target, key } = objective(g);
  if (key === "score" && g.turn <= 60) return;
  const scores = standings(g);
  const top = Math.max(...alive.map((i) => scores[i]));
  const tied = alive.filter((i) => scores[i] === top);
  if (top >= target && tied.length === 1) return tied[0];
}
