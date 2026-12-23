import type { Factor } from "../../../game/islands/colony.js";

// Palette validated for colour-blind separation against the #101f24 panel.
// Colours follow the entity: gold, timber and stores keep their hue everywhere.
export const hue = {
  gold: "#b8892a",
  wood: "#d4603a",
  food: "#2fa874",
  happy: "#3f8fd0",
  morale: "#cf4f86",
  rise: "#3f8fd0",
  fall: "#d4603a",
};
export type Series = {
  name: string;
  color: string;
  values: number[];
  reference?: boolean;
};
const attr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
function ceiling(v: number) {
  if (v <= 0) return 4;
  const step = 10 ** Math.floor(Math.log10(v / 4));
  for (const m of [1, 2, 2.5, 5, 10])
    if (m * step * 4 >= v) return m * step * 4;
  return v;
}

const W = 460,
  H = 176,
  L = 34,
  R = 104,
  T = 12,
  B = 24;
// Line chart with direct end labels, a recessive grid and a hover crosshair.
export function lineChart(
  title: string,
  turns: number[],
  series: Series[],
  max?: number,
) {
  if (turns.length < 2)
    return (
      '<figure class="chart"><figcaption>' +
      title +
      '</figcaption><p class="empty">The ledger fills in as turns pass. End the turn to record the first entry.</p></figure>'
    );
  const top = max ?? ceiling(Math.max(...series.flatMap((s) => s.values)));
  const x = (j: number) => L + (j / (turns.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  let svg = "";
  for (let k = 0; k <= 4; k++) {
    const v = (top / 4) * k;
    svg +=
      '<line class="grid" x1="' +
      L +
      '" x2="' +
      (W - R) +
      '" y1="' +
      y(v) +
      '" y2="' +
      y(v) +
      '"/>' +
      '<text class="axis" x="' +
      (L - 6) +
      '" y="' +
      (y(v) + 3.5) +
      '" text-anchor="end">' +
      Math.round(v) +
      "</text>";
  }
  const ticks = [
    ...new Set([0, Math.floor((turns.length - 1) / 2), turns.length - 1]),
  ];
  for (const j of ticks)
    svg +=
      '<text class="axis" x="' +
      x(j) +
      '" y="' +
      (H - 6) +
      '" text-anchor="middle">T' +
      turns[j] +
      "</text>";
  for (const s of series) {
    const d = s.values
      .map((v, j) => (j ? "L" : "M") + x(j).toFixed(1) + " " + y(v).toFixed(1))
      .join("");
    svg +=
      '<path d="' +
      d +
      '" stroke="' +
      s.color +
      '" class="' +
      (s.reference ? "ref" : "line") +
      '"/>';
  }
  // End labels name each series, nudged apart so they never collide.
  const ends = series
    .map((s) => ({ s, y: y(s.values.at(-1)!) }))
    .sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++)
    ends[k].y = Math.max(ends[k].y, ends[k - 1].y + 13);
  for (const e of ends) {
    const last = e.s.values.at(-1)!;
    if (!e.s.reference)
      svg +=
        '<circle class="dot" cx="' +
        x(turns.length - 1) +
        '" cy="' +
        y(last) +
        '" r="4" fill="' +
        e.s.color +
        '"/>';
    svg +=
      '<text class="label" x="' +
      (W - R + 9) +
      '" y="' +
      (e.y + 4) +
      '">' +
      e.s.name +
      ' <tspan class="value">' +
      Math.round(last) +
      "</tspan></text>";
  }
  svg += '<line class="cross" y1="' + T + '" y2="' + (H - B) + '"/>';
  // Hit columns span the full gap between turns, wider than the marks.
  const gap = (W - L - R) / (turns.length - 1);
  turns.forEach((turn, j) => {
    const tip =
      "<b>Turn " +
      turn +
      "</b>" +
      series
        .map(
          (s) =>
            '<div><i style="background:' +
            s.color +
            '"></i>' +
            s.name +
            "<span>" +
            Math.round(s.values[j]) +
            "</span></div>",
        )
        .join("");
    svg +=
      '<rect class="hit" x="' +
      (x(j) - gap / 2) +
      '" y="' +
      T +
      '" width="' +
      gap +
      '" height="' +
      (H - T - B) +
      '" data-x="' +
      x(j) +
      '" data-tip="' +
      attr(tip) +
      '"/>';
  });
  return (
    '<figure class="chart"><figcaption>' +
    title +
    "</figcaption>" +
    '<svg viewBox="0 0 ' +
    W +
    " " +
    H +
    '" role="img" aria-label="' +
    attr(title) +
    '">' +
    svg +
    "</svg>" +
    '<div class="tip"></div></figure>'
  );
}

// Diverging bars: what pushes a value up (blue) or down (orange) from zero.
export function drivers(
  title: string,
  factors: Factor[],
  current: number,
  target: number,
) {
  const span = Math.max(30, ...factors.map(([, v]) => Math.abs(v)));
  const rows = factors
    .map(([label, v]) => {
      const w = (Math.abs(v) / span) * 50;
      return (
        '<div class="driver"><span>' +
        label +
        "</span>" +
        '<div class="track"><b style="' +
        (v >= 0 ? "left:50%" : "right:50%") +
        ";width:" +
        w +
        "%;background:" +
        (v >= 0 ? hue.rise : hue.fall) +
        '"></b></div>' +
        "<em>" +
        (v > 0 ? "+" : v < 0 ? "−" : "") +
        Math.abs(v) +
        "</em></div>"
      );
    })
    .join("");
  const trend =
    target > current
      ? "rising toward "
      : target < current
        ? "falling toward "
        : "steady at ";
  return (
    '<section class="drivers"><h3>' +
    title +
    "</h3>" +
    rows +
    '<p class="total">Now ' +
    current +
    " · " +
    trend +
    target +
    "</p></section>"
  );
}

export const tile = (
  label: string,
  value: string,
  note: string,
  warn = false,
) =>
  '<div class="tile' +
  (warn ? " warn" : "") +
  '"><small>' +
  label +
  "</small><strong>" +
  value +
  "</strong><span>" +
  note +
  "</span></div>";

// A meter for 0-100 scores, labelled in text so the bar is never the only cue.
export const meter = (value: number, color: string) =>
  '<div class="meter"><b style="width:' +
  Math.max(0, Math.min(100, value)) +
  "%;background:" +
  color +
  '"></b></div>';
