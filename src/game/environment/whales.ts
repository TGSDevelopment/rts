import {
  type Game,
  W,
  H,
  homes,
  cell,
  dist,
  near,
  land,
  rough,
  rng,
  stats,
} from "../core/world.js";
import { journal } from "../core/sight.js";

export const catchSize = 8;
export function seedPods(g: Game) {
  if (g.whales || g.practice) return;
  const random = rng(g.seed ^ 0xb8b371);
  const pods: number[] = [];
  const place = (p: number) => {
    if (!land(g, p) && pods.every((q) => dist(q, p) > 5)) pods.push(p);
  };
  for (const [x, y] of homes) {
    const p = cell(x - 1, y - 3);
    place(land(g, p) ? cell(x + 3, y - 3) : p);
  }
  for (let j = 0; j < 26; j++) {
    const p = Math.floor(random() * W * H);
    if (homes.every(([x, y]) => dist(p, cell(x, y)) > 7)) place(p);
  }
  g.whales = pods;
}

// Pods follow fish one hex per turn. Ships never block them or affect their course.
export function migrate(g: Game) {
  const random = rng(g.seed ^ Math.imul(g.turn, 0x517cc1b7));
  const pods = g.whales ?? [];
  for (const [j, p] of pods.entries()) {
    const options = near(p).filter(
      (q) => !land(g, q) && !pods.includes(q) && !rough(g, q),
    );
    if (options.length)
      pods[j] = options[Math.floor(random() * options.length)];
  }
}
export function fish(g: Game) {
  if (!g.whales?.length) return;
  for (const s of g.ships) {
    if (
      rough(g, s.p) ||
      !g.whales.some((p) => dist(s.p, p) <= 1 && !rough(g, p))
    )
      continue;
    const gain = Math.min(catchSize, stats(s).cap - s.food);
    if (gain <= 0) continue;
    s.food += gain;
    journal(
      g,
      "Turn " +
        g.turn +
        " · " +
        s.name +
        " netted fish near a whale pod · +" +
        gain +
        " stores.",
      [s.owner],
    );
  }
}
