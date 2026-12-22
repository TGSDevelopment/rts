// Audio belongs to the local player, never to the campaign save or server.
export const songs = [
  ["black-nag", "The Black Nag"],
  ["drunken-sailor", "Drunken Sailor"],
  ["greensleeves", "Greensleeves"],
  ["blow-the-man-down", "Blow the Man Down"],
  ["narrows", "Guns off the Narrows"],
] as const;
const battleIndex = songs.length - 1;
type Channel = "music" | "effects";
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
};
let ctx: AudioContext | undefined, music: GainNode, effects: GainNode;
let index = 0,
  battle = false,
  track: AudioBufferSourceNode | undefined;
let request: AbortController | undefined;
let failed = false;

function nowPlaying() {
  return !volumes.music
    ? "Music off"
    : failed
      ? "Track unavailable"
      : songs[battle ? battleIndex : index][1];
}
function refresh() {
  document
    .querySelectorAll("[data-current-song]")
    .forEach((label) => (label.textContent = nowPlaying()));
}
function gain(channel: Channel) {
  return (
    Math.pow(volumes[channel] / 100, 1.45) * (channel === "music" ? 0.85 : 0.78)
  );
}
function unlock() {
  if (!window.AudioContext || document.hidden) return;
  if (!ctx) {
    try {
      ctx = new AudioContext();
      music = ctx.createGain();
      effects = ctx.createGain();
      music.connect(ctx.destination);
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      effects.connect(limiter).connect(ctx.destination);
      music.gain.value = gain("music");
      effects.gain.value = gain("effects");
    } catch {
      ctx = undefined;
      return;
    }
  }
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
  if (!track && !request && !failed) void play();
}

// Decode one local piece at a time. An obsolete download or decode may finish
// after a battle begins, a track is skipped, or the user turns music off.
async function play() {
  request?.abort();
  request = undefined;
  if (track && ctx) {
    track.onended = null;
    track.stop(ctx.currentTime + 0.18);
    track = undefined;
    music.gain.cancelScheduledValues(ctx.currentTime);
    music.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
  }
  failed = false;
  refresh();
  if (!ctx || !volumes.music) return;
  const pending = (request = new AbortController());
  const selected = battle ? battleIndex : index;
  try {
    const file = await fetch(
      new URL("audio/music/" + songs[selected][0] + ".mp3", document.baseURI),
      { signal: pending.signal },
    );
    if (!file.ok) throw Error("Missing music");
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
    if (request !== pending) return;
    const current = (track = ctx.createBufferSource());
    current.buffer = buffer;
    current.connect(music);
    current.loop = battle;
    current.onended = () => {
      if (track === current) {
        track = undefined;
        nextSong();
      }
    };
    music.gain.setTargetAtTime(gain("music"), ctx.currentTime, 0.12);
    current.start();
  } catch {
    if (request === pending) {
      failed = true;
      refresh();
    }
  } finally {
    if (request === pending) request = undefined;
  }
}
function nextSong() {
  index = (index + 1) % battleIndex;
  void play();
}
export function battleMusic(on: boolean) {
  if (on === battle) return;
  battle = on;
  if (!on) index = (index + 1) % battleIndex;
  void play();
}

function change(channel: Channel, level: number) {
  const before = volumes[channel];
  volumes[channel] = level;
  try {
    localStorage.setItem("blackwake-" + channel, String(level));
  } catch {}
  if (ctx) {
    const node = channel === "music" ? music : effects;
    node.gain.setTargetAtTime(gain(channel), ctx.currentTime, 0.015);
  }
  if (channel === "music" && (!before || !level || failed)) void play();
}
export function soundSettings() {
  const row = (
    key: Channel,
    label: string,
  ) => `<label class="soundRow"><span>${label}</span>
    <output>${volumes[key]}%</output>
    <input type="range" data-volume="${key}" aria-label="${label}" min="0" max="100" value="${volumes[key]}"></label>`;
  return `<div class="soundPanel">
    ${row("music", "Music volume")}${row("effects", "Sound effects")}
    <div class="playing"><span><small>Now playing</small><b data-current-song>${nowPlaying()}</b></span>
    <button type="button" data-skip-song aria-label="Next track"${!volumes.music ? " disabled" : ""}>Next track ›</button></div>
  </div>`;
}

export function initSound() {
  // The first trusted gesture unlocks Web Audio on phones and desktop.
  for (const name of ["pointerdown", "keydown", "click"])
    document.addEventListener(name, unlock, { capture: true });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend().catch(() => {});
    else unlock();
  });
  document.addEventListener("input", (event) => {
    const slider = event.target;
    if (!(slider instanceof HTMLInputElement)) return;
    const key = slider.dataset.volume;
    if (key !== "music" && key !== "effects") return;
    change(key, slider.valueAsNumber);
    slider.closest("label")!.querySelector("output")!.textContent =
      slider.value + "%";
    if (key === "music")
      slider
        .closest(".soundPanel")!
        .querySelector<HTMLButtonElement>("[data-skip-song]")!.disabled =
        !volumes.music;
  });
  document.addEventListener("click", (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest("[data-skip-song]")
    )
      nextSong();
  });
}
export function effectsBus() {
  if (ctx && volumes.effects && !document.hidden) return { ctx, effects };
}
