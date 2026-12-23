import { catchSize } from "../../game/environment/whales.js";
import {
  type Game,
  type Port,
  type Pos,
  rough,
} from "../../game/core/world.js";

let atlas: HTMLImageElement | undefined;
export function shoreArt() {
  if (!atlas) {
    atlas = new Image();
    atlas.src = "images/shores.webp";
  }
  return atlas;
}
export const coastRects: [number, number, number, number][] = [
  [0, 150, 614, 365],
  [627, 185, 627, 360],
  [0, 740, 614, 375],
  [627, 740, 627, 375],
];
const types = ["spires", "mangrove", "lagoon", "salt"];
export function shoreIndex(o: Port) {
  return o.level ? -1 : types.indexOf(o.site ?? "");
}
export function chartIsland(
  c: CanvasRenderingContext2D,
  o: Port,
  p: Pos,
  size: number,
) {
  const k = shoreIndex(o);
  if (k < 0) return false;
  const rect = coastRects[k],
    height = (size * rect[3]) / rect[2];
  c.save();
  c.filter = "sepia(65%) saturate(72%) contrast(115%)";
  c.drawImage(
    shoreArt(),
    ...rect,
    p.x - size / 2,
    p.y - height / 2,
    size,
    height,
  );
  c.restore();
  return true;
}

// A mother and calf are drawn at chart scale. In open water the whales
// surface in turn, with wakes and a short jet of spray.
function whale(c: CanvasRenderingContext2D, chart: boolean, t: number) {
  const lift = chart ? 1 : 0.6 + 0.4 * Math.cos(t);
  c.globalAlpha = lift;
  c.fillStyle = chart ? "#64431f" : "#204357";
  c.strokeStyle = chart ? "#f3cf90" : "#96cacc";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-20, 0);
  c.bezierCurveTo(-18, -16, 7, -8, 18, -1);
  c.quadraticCurveTo(20, -6, 26, -6);
  c.quadraticCurveTo(25, -2, 23, 0);
  c.quadraticCurveTo(25, 2, 26, 6);
  c.quadraticCurveTo(20, 6, 18, 1);
  c.bezierCurveTo(8, 5, 5, 7, 1, 7);
  c.lineTo(6, 13);
  c.quadraticCurveTo(-2, 12, -6, 7);
  c.quadraticCurveTo(-18, 8, -20, 0);
  c.fill();
  c.stroke();
  c.strokeStyle = chart ? "#64431f" : "#d1f5ed";
  c.beginPath();
  c.moveTo(-19, -5);
  c.quadraticCurveTo(-9, -15, 7, -9);
  c.moveTo(-18, 6);
  c.quadraticCurveTo(-14, 11, -7, 11);
  c.stroke();
  if (chart || lift < 0.85) return;
  c.beginPath();
  for (const x of [-4, 4]) {
    c.moveTo(-10, -3);
    c.quadraticCurveTo(-10, -16, -10 + x, -14);
  }
  c.stroke();
}

export function sightings(
  c: CanvasRenderingContext2D,
  g: Game,
  screen: (p: number) => Pos,
  z: number,
  time: number,
) {
  const chart = time < 0;
  if (z > 0.35)
    for (const p of g.whales ?? []) {
      const { x, y } = screen(p);
      c.save();
      c.translate(x + 22 * z, y - 15 * z);
      c.rotate(-0.32);
      c.scale(z * 1.15, z * 1.15);
      whale(c, chart, time + p);
      c.translate(-7, 20);
      c.scale(0.6, 0.6);
      whale(c, chart, time + p + 1);
      c.restore();
    }
  if (!g.discovery) return;
  const { x, y } = screen(g.discovery.p);
  c.save();
  c.translate(x, y);
  c.strokeStyle = chart ? "#932f13" : "#ffe399";
  c.lineWidth = 2;
  c.setLineDash([6, 4]);
  c.beginPath();
  c.ellipse(0, 0, Math.max(10, 81 * z), Math.max(8, 43 * z), 0, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  c.translate(0, -Math.max(10, 48 * z));
  c.fillStyle = "#842618";
  c.beginPath();
  c.arc(0, 0, 10, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#ffdf9c";
  c.stroke();
  c.textAlign = "center";
  c.fillStyle = "#fff3ce";
  c.font = "bold 14px Georgia";
  c.fillText("★", 0, 5);
  c.restore();
}
export function whaleNote(g: Game, p: number) {
  if (!g.whales?.includes(p)) return "";
  return rough(g, p)
    ? "Whales · Fishing suspended in storms"
    : "Whales · Finish within one hex in calm water for up to " +
        catchSize +
        " stores";
}
