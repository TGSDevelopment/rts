import { type Bank, type Arena, rng } from "../../game/core/world.js";

// Draw a depth field once per reef. The same contour produces submerged
// shelves, dark coral, dry rock and foam along the waterline at every zoom.
const reefs = new Map<number, HTMLCanvasElement>();
function noise(random: () => number) {
  const row = 64;
  const values = Float32Array.from({ length: row * row }, () => random());
  return (x: number, y: number) => {
    const a = Math.floor(x),
      b = Math.floor(y),
      u = x - a,
      v = y - b;
    const n = (a % row) + (b % row) * row;
    return (
      ((1 - u) * values[n] + u * values[n + 1]) * (1 - v) +
      ((1 - u) * values[n + row] + u * values[n + row + 1]) * v
    );
  };
}
function reef(seed: number) {
  const sprite = document.createElement("canvas");
  const size = 384;
  sprite.width = sprite.height = size;
  const ctx = sprite.getContext("2d")!;
  const pixels = ctx.createImageData(size, size);
  const random = rng(seed),
    sample = noise(random);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const distance = Math.hypot(u - 0.5, v - 0.5) * 2;
      const height =
        0.57 * sample(2 + u * 4, v * 4) +
        0.27 * sample(u * 10, v * 10) +
        0.13 * sample(u * 22, v * 22) +
        0.09 * sample(u * 53, v * 53) -
        0.32 * distance ** 3;
      const light = 36 * (random() - 0.5);
      const color = reefColor(height);
      const p = (y * size + x) * 4;
      for (let j = 0; j < 3; j++) pixels.data[p + j] = color[j] + light;
      pixels.data[p + 3] =
        color[3] * Math.min(1, Math.max(0, 5 - 5 * distance));
    }
  ctx.putImageData(pixels, 0, 0);
  return sprite;
}
function reefColor(level: number) {
  if (level < 0.28) return [41, 126, 125, 60];
  if (level < 0.39) return [27, 184, 157, 104];
  if (level < 0.46) return [67, 192, 166, 157];
  if (level < 0.54) return [16, 79, 69, 212];
  if (level < 0.6) return [35, 106, 81, 203];
  if (level < 0.625) return [213, 242, 221, 205];
  if (level < 0.67) return [75, 71, 47, 234];
  if (level < 0.72) return [138, 118, 78, 236];
  return [202, 178, 125, 250];
}
function shoal(c: CanvasRenderingContext2D, r: number) {
  const seed = Math.floor(r * 731);
  if (!reefs.has(seed)) {
    if (reefs.size >= 4) reefs.clear();
    reefs.set(seed, reef(seed));
  }
  c.drawImage(reefs.get(seed)!, -r, -r, 2 * r, 2 * r);
}

export function grounds(c: CanvasRenderingContext2D, b: Arena) {
  for (const a of b.banks ?? []) {
    c.save();
    c.translate(a.x, a.y);
    const r = a.radius;
    const tint = { mist: "#cfdddf", shoal: "#56e4c1", current: "#459dda" }[
      a.kind
    ];
    const water = c.createRadialGradient(0, 0, 0, 0, 0, r);
    water.addColorStop(0, tint + "70");
    water.addColorStop(0.8, tint + "56");
    water.addColorStop(1, tint + "29");
    c.fillStyle = water;
    c.strokeStyle = tint + "9a";
    c.lineWidth = 1.3;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.setLineDash([5, 8]);
    c.stroke();
    c.setLineDash([]);
    if (a.kind === "shoal") {
      c.clip();
      shoal(c, r);
    }
    if (a.kind === "mist") {
      const random = rng(Math.floor(r * 123));
      for (let j = 0; j < 32; j++) {
        const theta = random() * Math.PI * 2,
          d = Math.sqrt(random()) * r * 0.83;
        const x = Math.cos(theta) * d,
          y = Math.sin(theta) * d;
        const cloud = c.createRadialGradient(x, y, 0, x, y, r * 0.5);
        cloud.addColorStop(0, "#f6ffff73");
        cloud.addColorStop(1, "#d0dedf00");
        c.fillStyle = cloud;
        c.fillRect(x - r * 0.5, y - r * 0.5, r, r);
      }
    }
    c.restore();
  }
}
export function ripples(c: CanvasRenderingContext2D, a: Bank, t: number) {
  const r = a.radius;
  c.save();
  c.translate(a.x, a.y);
  c.rotate(a.direction);
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.clip();
  const tidal = a.kind === "current";
  c.strokeStyle = tidal ? "#b7f0ff" : "#e1fffa";
  c.lineWidth = tidal ? 2 : 1;
  for (let j = 0; j < 40; j++) {
    const f = (j * 0.179 + t * (tidal ? 0.29 : 0.1)) % 1;
    const x = (2 * f - 1) * r,
      y = (((j * 0.651) % 1) * 2 - 1) * r;
    c.globalAlpha = Math.sin(Math.PI * f) * (tidal ? 0.55 : 0.36);
    c.beginPath();
    c.moveTo(x - (tidal ? 28 : 11), y);
    c.lineTo(x, y);
    if (tidal) {
      c.lineTo(x - 6, y - 4);
      c.moveTo(x, y);
      c.lineTo(x - 6, y + 4);
    }
    c.stroke();
  }
  c.restore();
}
