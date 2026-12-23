import { between, recording } from "./score.js";

function ease(n: number) {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
}
// Distances are in world units. One horizontal hex measures 120.
export function beachMix(zoom: number, distance: number) {
  return ease((zoom - 0.85) / 0.75) * ease((260 - distance) / 200);
}

export class Sea {
  private waves: GainNode;
  private surf: GainNode;
  private loaded = new Set<string>();
  private cries?: AudioBuffer;
  private nextCry = Infinity;
  private coast = 0;
  private lastCall = Math.floor(Math.random() * 4);
  private quiet = false;
  private enabled = false;

  constructor(
    private ctx: AudioContext,
    private bus: GainNode,
  ) {
    this.waves = ctx.createGain();
    this.surf = ctx.createGain();
    this.waves.connect(bus);
    this.surf.connect(bus);
  }

  enable(on: boolean) {
    if (this.enabled === on) return;
    this.enabled = on;
    if (!on) return;
    void this.loop("drift", this.waves);
    this.blend();
    this.nextCry = this.ctx.currentTime + between(12, 35);
  }

  private async loop(name: string, gain: GainNode) {
    if (this.loaded.has(name)) return;
    this.loaded.add(name);
    try {
      const buffer = await recording(this.ctx, "sea/" + name);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const rise = this.ctx.createGain();
      rise.gain.setValueAtTime(0, this.ctx.currentTime);
      rise.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 2);
      source.connect(rise).connect(gain);
      source.start(0, between(0, buffer.duration));
    } catch {
      // A missing layer must leave the other channels playable.
      this.loaded.delete(name);
    }
  }

  view(coast: number, battle: boolean) {
    if (this.coast === coast && this.quiet === battle) return;
    this.coast = coast;
    this.quiet = battle;
    this.blend();
  }

  private blend() {
    if (!this.enabled) return;
    const near = this.quiet ? 0 : this.coast;
    if (near > 0.01) void this.loop("strand", this.surf);
    const now = this.ctx.currentTime;
    this.waves.gain.setTargetAtTime(
      this.quiet ? 0.24 : 1 - 0.62 * near,
      now,
      0.85,
    );
    this.surf.gain.setTargetAtTime(near, now, 0.85);
  }

  private canCall() {
    return this.enabled && !this.quiet;
  }
  async tick() {
    if (!this.canCall() || this.ctx.currentTime < this.nextCry) return;
    this.nextCry =
      this.ctx.currentTime + between(48, 112) * (1 - 0.35 * this.coast);
    try {
      this.cries ??= await recording(this.ctx, "sea/gulls");
      if (!this.canCall()) return;
      const source = this.ctx.createBufferSource();
      source.buffer = this.cries;
      source.playbackRate.value = between(0.92, 1.08);
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = between(-0.65, 0.65);
      const level = this.ctx.createGain();
      level.gain.value = between(0.24, 0.42) + 0.08 * this.coast;
      source.connect(pan).connect(level).connect(this.bus);
      // Each two-second window contains one isolated call or short exchange.
      const next = (this.lastCall + 1 + Math.floor(Math.random() * 3)) % 4;
      this.lastCall = next;
      source.start(0, next * 2, 2);
    } catch {
      // Another distant call can try again after the normal quiet interval.
    }
  }
}
