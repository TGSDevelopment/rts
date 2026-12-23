// Audio belongs to the local player, never to the campaign save or server.
import { Score } from "./score.js";
import { Sea } from "./sea.js";
type Channel = "music" | "effects" | "ambience";
const setting = (channel: Channel, fallback: number) => {
  try {
    const stored = localStorage.getItem("blackwake-" + channel);
    if (stored !== null && Number.isFinite(+stored))
      return Math.min(100, Math.max(0, Math.round(+stored)));
  } catch {}
  return fallback;
};
const volumes = {
  music: setting("music", 35),
  effects: setting("effects", 65),
  ambience: setting("ambience", 55),
};
let battle = false,
  coast = 0;
type Mix = {
  ctx: AudioContext;
  channels: Record<Channel, GainNode>;
  score: Score;
  sea: Sea;
};
let mix: Mix | undefined;

function nowPlaying() {
  return volumes.music ? (mix?.score.title ?? "Between tracks") : "Music off";
}
function refresh() {
  document
    .querySelectorAll("[data-current-song]")
    .forEach((label) => (label.textContent = nowPlaying()));
  document
    .querySelectorAll<HTMLButtonElement>("[data-skip-song]")
    .forEach((button) => (button.disabled = battle || !volumes.music));
}
function gain(channel: Channel) {
  const balance = { music: 0.85, ambience: 0.24, effects: 0.78 };
  return (volumes[channel] / 100) ** 1.45 * balance[channel];
}
function setup() {
  const ctx = new AudioContext();
  const channels = {
    music: ctx.createGain(),
    ambience: ctx.createGain(),
    effects: ctx.createGain(),
  };
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  channels.effects.connect(limiter).connect(ctx.destination);
  channels.music.connect(ctx.destination);
  channels.ambience.connect(ctx.destination);
  for (const key of Object.keys(channels) as Channel[])
    channels[key].gain.value = gain(key);
  const score = new Score(ctx, channels.music, refresh);
  const sea = new Sea(ctx, channels.ambience);
  score.enable(!!volumes.music);
  sea.enable(!!volumes.ambience);
  sea.view(coast, battle);
  score.battle(battle);
  window.setInterval(() => {
    if (document.hidden || ctx.state !== "running") return;
    score.tick();
    void sea.tick();
  }, 500);
  return { ctx, channels, score, sea };
}
function unlock() {
  if (!window.AudioContext || document.hidden) return;
  if (!mix) {
    try {
      mix = setup();
      refresh();
    } catch {
      return;
    }
  }
  if (mix.ctx.state !== "running") void mix.ctx.resume().catch(() => {});
}

export function shoreSound(amount: number) {
  if (coast === amount) return;
  coast = amount;
  mix?.sea.view(coast, battle);
}
export function battleMusic(on: boolean) {
  if (on === battle) return;
  battle = on;
  mix?.sea.view(coast, on);
  mix?.score.battle(on);
  refresh();
}
function change(channel: Channel, level: number) {
  volumes[channel] = level;
  try {
    localStorage.setItem("blackwake-" + channel, String(level));
  } catch {}
  if (!mix) return;
  mix.channels[channel].gain.setTargetAtTime(
    gain(channel),
    mix.ctx.currentTime,
    0.025,
  );
  if (channel === "music") mix.score.enable(level > 0);
  if (channel === "ambience") mix.sea.enable(level > 0);
  refresh();
}
export function soundSettings() {
  const row = (
    key: Channel,
    label: string,
  ) => `<label class="soundRow"><span>${label}</span>
    <output>${volumes[key]}%</output>
    <input type="range" data-volume="${key}" aria-label="${label}" min="0" max="100" value="${volumes[key]}"></label>`;
  return `<div class="soundPanel">
    ${row("music", "Music volume")}${row("ambience", "Sea ambience")}${row("effects", "Sound effects")}
    <div class="playing"><span><small>Soundtrack</small><b data-current-song>${nowPlaying()}</b></span>
    <button type="button" data-skip-song aria-label="Next track"${battle || !volumes.music ? " disabled" : ""}>Next track ›</button></div>
  </div>`;
}

export function initSound() {
  // The first trusted gesture unlocks Web Audio on phones and desktop.
  for (const name of ["pointerdown", "keydown", "click"])
    document.addEventListener(name, unlock, { capture: true });
  document.addEventListener("visibilitychange", () => {
    if (!mix) return;
    if (document.hidden) void mix.ctx.suspend().catch(() => {});
    else unlock();
  });
  document.addEventListener("input", (event) => {
    const slider = event.target;
    if (!(slider instanceof HTMLInputElement)) return;
    const key = slider.dataset.volume;
    if (key !== "music" && key !== "effects" && key !== "ambience") return;
    change(key, slider.valueAsNumber);
    slider.closest("label")!.querySelector("output")!.textContent =
      slider.value + "%";
  });
  document.addEventListener("click", (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest("[data-skip-song]")
    )
      mix?.score.skip();
  });
}
export function effectsBus() {
  if (mix && volumes.effects && !document.hidden)
    return { ctx: mix.ctx, effects: mix.channels.effects };
}
