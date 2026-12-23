import { type Arena, type Shot, type Kind } from "../../game/core/world.js";

// Anchor the visual clock to the last simulation tick, including on a sparse connection.
// Only extrapolate one snapshot. The simulation still owns every impact.
export function frameClock() {
  let stamp = -1,
    arrival = 0,
    displayed = 0;
  return (remaining: number, now: number) => {
    if (remaining !== stamp) {
      stamp = remaining;
      arrival = now;
      // A late half-tick (for an impact or command) must never rewind a ball in flight.
      if (displayed > remaining || remaining - displayed > 0.1)
        displayed = remaining;
    }
    const age = Math.min(
      0.1,
      Math.max(remaining - displayed, now - arrival, 0),
    );
    displayed = remaining - age;
    return age;
  };
}

const clouds = new Map<string, HTMLCanvasElement>();
function puff(
  c: CanvasRenderingContext2D,
  [x, y]: [number, number],
  r: number,
  color: string,
  alpha: number,
) {
  let sprite = clouds.get(color);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 96;
    const ctx = sprite.getContext("2d")!;
    const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, color);
    g.addColorStop(0.45, color + "b0");
    g.addColorStop(1, color + "00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
    clouds.set(color, sprite);
  }
  c.globalAlpha = alpha;
  c.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}
const guns: Record<Kind, number> = {
  line: 9,
  frigate: 7,
  brig: 5,
  scout: 3,
  trade: 3,
  supply: 3,
};

function powder(
  c: CanvasRenderingContext2D,
  { x, y, angle, wind }: { x: number; y: number; angle: number; wind: number },
  t: number,
  j: number,
) {
  const flame = Math.max(0, 1 - t / 0.13);
  if (flame > 0) {
    puff(c, [x, y], 37 * flame, "#ff981d", 0.95);
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(flame, flame);
    c.beginPath();
    c.moveTo(-3, -4);
    c.lineTo(19, -2);
    c.lineTo(32, 0);
    c.lineTo(15, 3);
    c.lineTo(-3, 5);
    c.fillStyle = "#fff7bc";
    c.fill();
    c.restore();
  }
  const fade = Math.max(0, 1 - t / 1.25);
  for (let k = 0; k < 4; k++) {
    const bearing = angle + 0.65 * Math.sin(j * 31 + k * 14);
    const travel = (1 - Math.exp(-5 * t)) * (13 + 6 * k);
    const px = x + Math.cos(bearing) * travel + Math.cos(wind) * t * 48;
    const py = y + Math.sin(bearing) * travel + Math.sin(wind) * t * 48;
    puff(
      c,
      [px, py],
      7 + t * (20 + k * 6),
      k === 0 ? "#626464" : "#f3e8d6",
      fade * fade * 0.67,
    );
  }
}

function ball(
  c: CanvasRenderingContext2D,
  shot: Shot,
  x: number,
  y: number,
  f: number,
) {
  const dx = shot.x - x,
    dy = shot.y - y;
  const height = Math.min(19, Math.hypot(dx, dy) * 0.07);
  const px = x + dx * f,
    water = y + dy * f,
    py = water - 4 * height * f * (1 - f);
  c.fillStyle = "#0c18286e";
  c.beginPath();
  c.ellipse(px, water + 3, 4, 2, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(px, py);
  c.rotate(Math.atan2(dy - 4 * height * (1 - 2 * f), dx));
  c.beginPath();
  c.moveTo(-Math.min(36, Math.hypot(dx, dy) * f), 0);
  c.lineTo(0, -1.6);
  c.lineTo(0, 1.6);
  c.fillStyle = shot.chain ? "#b3eaffb5" : "#ffe4ad99";
  c.fill();
  if (shot.chain) {
    c.rotate(f * 19);
    c.fillStyle = "#98daf7";
    c.fillRect(-1, -6, 2, 12);
  }
  for (const offset of shot.chain ? [-5, 5] : [0]) {
    c.beginPath();
    c.arc(0, offset, 2.7, 0, Math.PI * 2);
    c.fillStyle = "#241811";
    c.fill();
    c.lineWidth = 0.9;
    c.strokeStyle = shot.chain ? "#b6e7ff" : "#ffdc90";
    c.stroke();
  }
  c.restore();
}

function salvo(
  c: CanvasRenderingContext2D,
  b: Arena,
  s: Shot,
  elapsed: number,
) {
  const angle = Math.atan2(s.y - s.start.y, s.x - s.start.x);
  const heading = s.heading ?? angle + Math.PI / 2;
  const side = Math.sin(angle - heading) < 0 ? -1 : 1;
  const count = guns[b.units[s.from].kind];
  for (let j = 0; j < count; j++) {
    const along = (j - (count - 1) / 2) * 8;
    const x =
      s.start.x + Math.cos(heading) * along - Math.sin(heading) * side * 15;
    const y =
      s.start.y + Math.sin(heading) * along + Math.cos(heading) * side * 15;
    const delay = ((j * 5) % count) * 0.013 + j * 0.005;
    const age = elapsed - delay;
    if (age < 0) continue;
    powder(c, { x, y, angle, wind: b.wind ?? 0 }, age, j);
    const f = age / (s.duration - delay);
    if (f < 1) ball(c, s, x, y, f);
  }
}
function impact(
  c: CanvasRenderingContext2D,
  hit: boolean,
  x: number,
  y: number,
  t: number,
) {
  const fade = 1 - t;
  c.save();
  c.translate(x, y);
  if (hit) {
    const flame = Math.max(0, 1 - t * 3);
    puff(c, [0, 0], 52 + 8 * t, "#ff6a17", flame);
    puff(c, [0, 0], 28, "#ffec96", flame);
    for (let j = 0; j < 8; j++)
      puff(
        c,
        [Math.cos(j * 5) * t * 22, -t * (18 + 5 * j)],
        10 + 35 * t,
        "#48403a",
        0.48 * fade,
      );
  } else {
    c.beginPath();
    c.ellipse(0, 0, 11 + 48 * t, 7 + 30 * t, 0, 0, Math.PI * 2);
    c.strokeStyle = "#d1ffff";
    c.globalAlpha = fade;
    c.lineWidth = 2;
    c.stroke();
    puff(c, [0, -Math.sin(Math.PI * t) * 17], 10 + 22 * t, "#c4eef3", fade);
  }
  for (let j = 0; j < 26; j++) {
    const vx = Math.sin(j * 5) * (hit ? 66 : 34);
    const vy = (j % 7) * 9 + (hit ? 12 : 42);
    const px = vx * t,
      py = -vy * t + 96 * t * t;
    c.globalAlpha = fade;
    c.strokeStyle = hit ? (j % 3 ? "#ffc776" : "#4a2c1e") : "#efffff";
    c.lineWidth = 1 + (j % 3);
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px - vx * 0.07, py + (vy - 192 * t) * 0.07);
    c.stroke();
  }
  c.restore();
}
export function gunnery(c: CanvasRenderingContext2D, b: Arena, age: number) {
  c.save();
  for (const shot of b.shots)
    salvo(c, b, shot, shot.duration - shot.time + age);
  for (const f of b.fx) {
    const elapsed = 0.85 - f.t + age;
    if (f.volley) salvo(c, b, f.volley, f.volley.duration + elapsed);
    if (elapsed < 0.85) impact(c, f.hit, f.x, f.y, Math.max(0, elapsed / 0.85));
  }
  c.restore();
}
