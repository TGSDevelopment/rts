import { effectsBus } from "./audio.js";
import { type Game, type Arena, rough } from "../../game/core/world.js";

export type Cue =
  | "sail"
  | "build"
  | "upgrade"
  | "bell"
  | "cannon"
  | "impact"
  | "splash"
  | "sink"
  | "flare"
  | "victory"
  | "loss"
  | "storm";

// Build short mono samples once. Small speed and pan variations keep volleys
// and successive courses from sounding identical.
const samples = new Map<Cue, AudioBuffer>();
const last = new Map<Cue, number>();
function sample(ctx: AudioContext, id: Cue) {
  const rate = 24000;
  const out = ctx.createBuffer(1, rate * 2, rate);
  const x = out.getChannelData(0);
  function tone(
    start: number,
    hz: number,
    length: number,
    volume: number,
    end = hz,
  ) {
    const offset = Math.round(start * rate);
    let phase = 0;
    for (let j = 0; j < length * rate && j + offset < x.length; j++) {
      const t = j / rate;
      phase +=
        (2 * Math.PI * (end + (hz - end) * Math.exp((-6 * t) / length))) / rate;
      x[j + offset] +=
        volume *
        Math.min(1, t * 260) *
        Math.exp((-6 * t) / length) *
        Math.sin(phase);
    }
  }
  // Band-limited noise with a separately adjustable swell and decay.
  function wash(
    start: number,
    length: number,
    volume: number,
    hz: number,
    rise = 0.005,
  ) {
    const offset = Math.round(start * rate),
      k = 1 - Math.exp((-Math.PI * 2 * hz) / rate);
    let low = 0,
      rumble = 0;
    for (let j = 0; j < length * rate && j + offset < x.length; j++) {
      const t = j / rate;
      low += k * (Math.random() * 2 - 1 - low);
      rumble += 0.013 * (low - rumble);
      x[j + offset] +=
        volume *
        (low - rumble) *
        Math.min(1, t / rise) *
        Math.exp((-5 * Math.max(0, t - rise)) / (length - rise));
    }
  }
  function wood(t: number, v: number) {
    tone(t, 205, 0.23, 0.24 * v, 142);
    tone(t, 470, 0.14, 0.12 * v, 422);
    wash(t, 0.13, 0.52 * v, 2800);
    wash(t, 0.31, 0.48 * v, 480);
  }
  function chime(t: number, pitch: number, vol: number) {
    for (const [harmonic, level] of [
      [1, 1],
      [2.01, 0.44],
      [2.65, 0.26],
      [4.08, 0.14],
    ])
      tone(t, pitch * harmonic, 1.35 / harmonic ** 0.5, vol * level);
  }
  switch (id) {
    case "sail":
    case "splash":
      wash(0, 1.6, 0.62, 540, id === "sail" ? 0.35 : 0.035);
      wash(0.07, 1.1, 0.21, 4600, id === "sail" ? 0.24 : 0.05);
      for (let j = 0; j < 40; j++) {
        const hz = 440 + Math.random() * 1550;
        tone(0.09 + Math.random() * 0.55, hz, 0.06, 0.024, hz * 1.52);
      }
      if (id === "sail") {
        for (let j = 0; j < 10; j++)
          tone(0.05 + j * 0.028, 162 + j * 8, 0.09, 0.045, 127 + j * 6);
        wash(0.48, 1.16, 0.36, 1350, 0.19);
      }
      break;
    case "build":
      wood(0, 1);
      wood(0.235, 0.73);
      wood(0.47, 1);
      tone(0.47, 1080, 0.39, 0.065);
      break;
    case "upgrade":
      wood(0, 0.48);
      chime(0.03, 440, 0.16);
      chime(0.19, 554, 0.13);
      chime(0.36, 659, 0.14);
      break;
    case "bell":
      chime(0, 587, 0.155);
      chime(0.24, 587, 0.12);
      break;
    case "cannon":
      for (const t of [0, 0.14, 0.29]) {
        tone(t, 139, 0.68, 0.55, 44);
        wash(t, 0.34, 0.79, 3800);
        wash(t, 1.42, 1.58, 225);
      }
      break;
    case "storm":
      wash(0, 1.96, 1.3, 190, 0.11);
      wash(0.18, 1.7, 0.74, 350, 0.12);
      wash(0.07, 1.7, 0.16, 3200, 0.37);
      tone(0.12, 85, 1.48, 0.25, 36);
      break;
    case "impact":
    case "sink":
      wood(0, 1.4);
      wash(0, 0.58, 0.92, 730);
      for (let j = 0; j < 9; j++) wood(Math.random() * 0.28, 0.24);
      if (id === "sink") {
        tone(0.14, 135, 1.5, 0.26, 32);
        wash(0.29, 1.65, 0.84, 780, 0.22);
        wash(0.45, 1.28, 0.34, 4400, 0.15);
      }
      break;
    case "flare":
      wash(0, 0.55, 0.44, 1500);
      tone(0.02, 410, 0.87, 0.13, 1750);
      wash(0.41, 0.72, 0.31, 6000);
      break;
    case "victory":
    case "loss":
      (id === "victory" ? [294, 370, 440, 587] : [330, 294, 220, 147]).forEach(
        (pitch, j) => chime(j * 0.16, pitch, 0.17),
      );
      break;
  }
  let peak = 0.8;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  for (let j = 0; j < x.length; j++) x[j] *= 0.84 / peak;
  samples.set(id, out);
  return out;
}
export function sound(id: Cue, delay = 0) {
  const bus = effectsBus();
  if (!bus) return;
  const { ctx, effects } = bus,
    at = ctx.currentTime + delay;
  if (at - (last.get(id) ?? -5) < (id === "sail" ? 0.62 : 0.14)) return;
  last.set(id, at);
  const src = ctx.createBufferSource();
  src.buffer = samples.get(id) ?? sample(ctx, id);
  src.playbackRate.value = 0.95 + Math.random() * 0.1;
  if (ctx.createStereoPanner) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 0.5;
    src.connect(pan).connect(effects);
  } else src.connect(effects);
  src.start(at);
}

export function liveCues(before: Arena | undefined, after: Arena): Cue[] {
  if (!before || after.time >= before.time) return [];
  const cues: Cue[] = [];
  if (
    after.units.some(
      (u, j) =>
        (u.service?.shots ?? 0) > (before.units[j]?.service?.shots ?? 0),
    )
  )
    cues.push("cannon");
  if (after.units.some((u, j) => !u.hp && before.units[j]?.hp))
    cues.push("sink");
  else if (after.units.some((u, j) => u.hp < before.units[j]?.hp))
    cues.push("impact");
  else if (
    after.fx.some(
      (f) => !f.hit && !before.fx.some((old) => old.x === f.x && old.y === f.y),
    )
  )
    cues.push("splash");
  return cues;
}
export function campaignCues(prev: Game, g: Game, seat: number): Cue[] {
  const report = g.reports?.[0];
  if (report && report.id !== prev.reports?.[0]?.id) {
    const win = report.sides[report.winner].owner === seat;
    return [
      report.manual || report.rounds ? "sink" : "cannon",
      win ? "victory" : "loss",
    ];
  }
  if (g.duel) {
    if (!prev.duel) return ["bell"];
    if (g.duel.live) return liveCues(prev.duel.live, g.duel.live);
    const a = prev.duel.salvo,
      b = g.duel.salvo;
    if (!a || !b) return [];
    const shots = b.boards.flatMap((v, j) =>
      v.shots.slice(a.boards[j].shots.length),
    );
    const flares = b.boards.some((v, j) => v.flares < a.boards[j].flares);
    if (shots.length)
      return [
        ...(flares ? ["flare" as const] : []),
        "cannon",
        shots.some((v) => v.sunk)
          ? "sink"
          : shots.some((v) => v.hit)
            ? "impact"
            : "splash",
      ];
    return flares ? ["flare"] : [];
  }
  const cues = new Set<Cue>();
  for (const o of g.ports) {
    const old = prev.ports.find((p) => p.p === o.p);
    if (o.owner === seat) {
      if (old?.owner !== seat) cues.add("victory");
      else if (o.level > old.level) cues.add("upgrade");
      else if (
        JSON.stringify(o.coast) !== JSON.stringify(old.coast) ||
        JSON.stringify(o.works) !== JSON.stringify(old.works)
      )
        cues.add("build");
    }
    if (o.siege && !old?.siege) cues.add("cannon");
    if (old && o.silenced && o.silenced > g.turn && o.silenced !== old.silenced)
      cues.add("cannon");
  }
  const prior = prev.ships.filter((s) => s.owner === seat);
  const members = new Map(
    prior.flatMap((s) => s.members.map((h) => [h.serial, h] as const)),
  );
  for (const s of g.ships) {
    if (s.owner !== seat) continue;
    const old = prior.find((v) => v.id === s.id);
    if (old && old.steps < s.steps) cues.add("sail");
    if (rough(g, s.p) && (!old || !rough(prev, old.p))) cues.add("storm");
    for (const h of s.members) {
      const last = members.get(h.serial);
      if (!last) cues.add("build");
      else if ((h.tech?.length ?? 0) > (last.tech?.length ?? 0))
        cues.add("upgrade");
      else if (h.captain && last.captain !== h.captain) cues.add("bell");
      else if (h.hp > last.hp && g.turn === prev.turn) cues.add("build");
    }
  }
  if (g.turn > prev.turn && !cues.size) cues.add("bell");
  return [...cues].slice(0, 3);
}
export function playCues(list: Cue[]) {
  list.forEach((cue, j) => sound(cue, j * 0.32));
}
