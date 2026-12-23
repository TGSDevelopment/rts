import {
  besieging,
  emptyService,
  stats,
  type Fleet,
  type Game,
} from "../core/world.js";
import { detached } from "./automation.js";

export const drillLimit = 40,
  drillGain = 2;
export function trainingBlock(g: Game, s: Fleet) {
  if (
    s.route ||
    s.escort ||
    s.shuttle ||
    s.restock ||
    s.explore ||
    detached(g, s) ||
    besieging(g, s)
  )
    return "End the current assignment first.";
  if (s.members.every((h) => h.xp >= drillLimit))
    return "All crews have reached the training limit.";
  const k = stats(s);
  if (s.mp < k.speed) return "Training needs a full turn of movement.";
  if (s.food < k.burn) return "Resupply before training.";
  return "";
}
export function setTraining(g: Game, s: Fleet, enabled: unknown) {
  if (typeof enabled !== "boolean") throw Error("Choose whether to train.");
  if (enabled) {
    const reason = trainingBlock(g, s);
    if (reason) throw Error(reason);
  }
  s.training = enabled;
  delete s.autoNote;
}

// Resolve once, after encounters. Moving manually takes precedence over drills.
export function trainFleets(g: Game) {
  for (const s of g.ships) {
    if (!s.training) continue;
    const reason = trainingBlock(g, s);
    if (reason) {
      if (s.members.every((h) => h.xp >= drillLimit)) s.training = false;
      s.autoNote = s.training ? "Training paused · " + reason : reason;
      continue;
    }
    s.food -= stats(s).burn;
    for (const h of s.members) {
      if (h.xp >= drillLimit) continue;
      h.xp = Math.min(drillLimit, h.xp + drillGain);
      const service = (h.service ??= emptyService());
      service.drills = (service.drills ?? 0) + 1;
    }
    s.training = s.members.some((h) => h.xp < drillLimit);
    s.autoNote = s.training
      ? "Fleet exercises underway"
      : "Training complete · Seek combat for more XP.";
  }
}
