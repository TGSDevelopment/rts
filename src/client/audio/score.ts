// Use the audio clock so a hidden tab never consumes a rest or queues up music.
export const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

const voyages = [
  ["soundings", "Deep Soundings"],
  ["privateer", "The Privateer"],
  ["lantern", "Lantern Watch"],
  ["passage", "The Western Passage"],
] as const;
const combat = ["leeward", "To Leeward"] as const;
type Piece = (typeof voyages)[number] | typeof combat;

export async function recording(
  ctx: AudioContext,
  path: string,
  signal?: AbortSignal,
) {
  const response = await fetch(
    new URL("audio/" + path + ".mp3", document.baseURI),
    { signal },
  );
  if (!response.ok) throw Error("Missing recording");
  const bytes = await response.arrayBuffer();
  signal?.throwIfAborted();
  return ctx.decodeAudioData(bytes);
}

export class Score {
  private remaining: Piece[] = [];
  private previous?: Piece;
  private pending?: AbortController;
  private active?: { source: AudioBufferSourceNode; fade: GainNode };
  private due: number;
  private fighting = false;
  private enabled = true;
  title = "Between tracks";

  constructor(
    private ctx: AudioContext,
    private bus: GainNode,
    private refresh: () => void,
  ) {
    this.due = ctx.currentTime + between(14, 28);
  }

  private draw() {
    if (!this.remaining.length) this.remaining = [...voyages];
    const pool = this.remaining.filter((piece) => piece !== this.previous);
    const next = pool[Math.floor(Math.random() * pool.length)];
    this.remaining.splice(this.remaining.indexOf(next), 1);
    this.previous = next;
    return next;
  }

  private stop(seconds: number) {
    this.pending?.abort();
    this.pending = undefined;
    if (!this.active) return;
    const { source, fade } = this.active;
    source.onended = null;
    fade.gain.setValueAtTime(1, this.ctx.currentTime);
    fade.gain.linearRampToValueAtTime(0, this.ctx.currentTime + seconds);
    source.stop(this.ctx.currentTime + seconds);
    this.active = undefined;
  }

  private rest(seconds: number) {
    this.due = this.ctx.currentTime + seconds;
    this.title = "Between tracks";
    this.refresh();
  }

  enable(on: boolean) {
    if (on === this.enabled) return;
    this.enabled = on;
    if (!on) this.stop(0.12);
    else void this.start();
  }

  battle(on: boolean) {
    if (on === this.fighting) return;
    this.fighting = on;
    this.stop(on ? 1.5 : 3);
    if (!on) this.rest(between(40, 85));
    else if (this.enabled) void this.start();
  }

  tick() {
    if (this.enabled && this.ctx.currentTime >= this.due) void this.start();
  }

  skip() {
    if (!this.enabled || this.fighting) return;
    this.stop(1.2);
    void this.start();
  }

  private async start() {
    this.due = Infinity;
    const request = (this.pending = new AbortController());
    const piece = this.fighting ? combat : this.draw();
    this.title = piece[1];
    this.refresh();
    try {
      const buffer = await recording(
        this.ctx,
        "music/" + piece[0],
        request.signal,
      );
      if (request.signal.aborted) return;
      const source = this.ctx.createBufferSource();
      const envelope = this.ctx.createGain();
      const fade = this.ctx.createGain();
      this.active = { source, fade };
      source.buffer = buffer;
      source.loop = this.fighting;
      source.connect(envelope).connect(fade).connect(this.bus);
      const now = this.ctx.currentTime;
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(1, now + (this.fighting ? 1.6 : 5));
      if (!this.fighting) {
        envelope.gain.setValueAtTime(1, now + buffer.duration - 9);
        envelope.gain.linearRampToValueAtTime(0, now + buffer.duration);
      }
      source.onended = () => {
        if (this.active?.source !== source) return;
        this.active = undefined;
        this.rest(between(105, 240));
      };
      source.start();
    } catch {
      if (request.signal.aborted) return;
      this.title = "Track unavailable";
      this.due = this.ctx.currentTime + 60;
      this.refresh();
    } finally {
      if (this.pending === request) this.pending = undefined;
    }
  }
}
