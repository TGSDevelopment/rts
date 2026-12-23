// Small, self-contained inventory marks. Each has a text equivalent wherever
// an amount is used by itself (including disabled purchase buttons).
const labels = { gold: "Gold", wood: "Timber", food: "Stores", crew: "Crew" };
export type Resource = keyof typeof labels;
const log =
  '<path fill="#aa532d" d="M3 2 16-3Q22-2 21 5L8 11Z"/><path stroke="#f09c58" d="m7 4 11-4m-9 7 8-3"/><ellipse fill="#ffd299" cx="5" cy="7" rx="4.5" ry="5.4"/><ellipse fill="#be7641" cx="5" cy="7" rx="2" ry="2.6"/>';
const marks = {
  gold:
    [0, 4, 8]
      .map(
        (y) =>
          '<g transform="translate(0 ' +
          (8 - y) +
          ')"><path fill="#d18a21" d="M2 8v4c0 5 20 5 20 0V8"/><path stroke="#ffcc51" d="M6 10v4m5-3v4m5-4v3"/><ellipse cx="12" cy="8" rx="10" ry="4.4" fill="#ffde69"/><ellipse cx="12" cy="8" rx="6.8" ry="2.5" fill="#dc9320" stroke="#fff2ad"/></g>',
      )
      .join("") +
    '<circle cx="21" cy="20" r="9" fill="#e8a025"/><circle cx="21" cy="20" r="7" fill="#ffd957" stroke="#fff5a4"/><path fill="#bd7114" stroke="none" d="m21 14 2 4 3 2-3 2-2 4-2-4-3-2 3-2z"/>',
  wood:
    '<g transform="translate(1 12)">' +
    log +
    '</g><g transform="translate(10 17)">' +
    log +
    '</g><g transform="translate(4 6)">' +
    log +
    "</g>",
  food: '<path fill="#3f896f" d="m2 8 14-5 14 5v17l-14 5-14-5z"/><path fill="#205346" d="m16 13 14-5v17l-14 5z"/><path fill="#90d1a8" d="m2 8 14-5 14 5-14 5Z"/><path fill="#f1d294" d="m8 10 13-5 4 1-13 6v12l-4-1z"/><path fill="none" stroke="#b1d9ac" stroke-width="2.1" d="M4 13v10l10 4m4-1 10-15m-10 4 10 8"/>',
  crew: '<path fill="#4585a4" d="M2 29q1-10 14-10t14 10Z"/><path fill="#f3e5c3" d="m8 20 8 8 8-8-8-3z"/><path fill="#ebb98a" d="M8 10q2 12 8 12t8-12Z"/><path fill="#28516c" stroke="#ffdf9f" stroke-width="1.7" d="M7 14 2 4l8 3Q16-2 22 7l8-3-5 10Q16 11 7 14Z"/><circle fill="#f6d070" cx="16" cy="8" r="2"/>',
};
export function amount(k: Resource, n: number | string, short = false) {
  return `<span class="amount res-${k}${short ? " short" : ""}" title="${labels[k]}">${n}<svg viewBox="0 0 32 32" role="img" aria-label="${labels[k]}" stroke="#4b301a" stroke-width="1.2" stroke-linejoin="round">${marks[k]}</svg></span>`;
}
type Cost = { gold: number; wood: number; crew?: number };
export function cost(c: Cost, wallet?: Cost) {
  return (
    '<span class="cost">' +
    (["gold", "wood", "crew"] as const)
      .map((k) =>
        c[k] !== undefined
          ? amount(k, c[k], !!wallet && (wallet[k] ?? 0) < c[k])
          : "",
      )
      .join("") +
    "</span>"
  );
}
export const supplyColor = (score: number, onDark = false) =>
  (onDark
    ? ["#ff8682", "#ffb475", "#f1d57c", "#9cdb91", "#58e4c9"]
    : ["#932911", "#89390c", "#724710", "#385320", "#14503c"])[
    Math.min(4, Math.floor(score / 20))
  ];
