// The roadmap: a treasure map of past and planned updates, opened from the title screen.
// Each entry is a dig site. Shipped work is "unearthed", work underway is "digging"
// and planned work is still "buried". Add new entries at the end, in voyage order.
// This module touches the DOM only inside the render and select functions.

export type Dig = "unearthed" | "digging" | "buried";
export type Entry = {
  id: string;
  title: string;
  status: Dig;
  // ISO date the update shipped. Leave it out while digging or buried.
  date?: string;
  // Short timing hint for unfinished work, such as "Next update".
  when?: string;
  summary: string;
  notes: string[];
};

export const entries: Entry[] = [
  {
    id: "maiden-voyage",
    title: "Maiden voyage",
    status: "unearthed",
    date: "2026-12-21",
    summary:
      "Blackwake sets sail. Three pirate factions and the British Empire race to hold eight ports on a seeded archipelago of 80 by 56 hexes.",
    notes: [
      "Simultaneous turns for one to four captains. Computer captains take empty seats.",
      "Private matches on a trusted network with npm run host, a match code and a password.",
      "Real-time fleet battles, or fast resolution when you would rather not take the helm.",
      "Trade routes, escorts, supply ships, outposts and an island economy with port analytics.",
      "Fog of war gives every seat its own chart, journal and battle reports.",
    ],
  },
  {
    id: "browser-edition",
    title: "Browser edition",
    status: "unearthed",
    date: "2026-12-21",
    summary:
      "Play solo in the browser with nothing to install. The full engine runs in the page against computer captains.",
    notes: [
      "Hosted on GitHub Pages and redeployed after the tests pass on every update.",
      "Campaigns save in your browser. Resume up to six from the game menu.",
      "Multiplayer still needs the Node server from the source download.",
    ],
  },
  {
    id: "harbor",
    title: "The illustrated harbor",
    status: "unearthed",
    date: "2026-12-21",
    summary:
      "Ports grow through four levels, and each level unlocks new ship designs, up to the ship of the line.",
    notes: [
      "Inspect each design's profile, upper deck and starting stats before you build.",
      "Stage several hulls and launch them together as one mixed fleet.",
      "Lighthouses extend a port's sight by one hex per level.",
      "Resource icons and level marks now appear across the campaign map.",
    ],
  },
  {
    id: "refits",
    title: "Refits and the tech tree",
    status: "unearthed",
    date: "2026-12-21",
    summary:
      "Fit individual ships from four upgrade branches: gunnery, sailing, hull and logistics.",
    notes: [
      "Three tiers per branch. Tier II locks the other path in that branch.",
      "Each fitting raises a ship's rank, up to 13.",
      "Fleet analytics compare broadside damage and remaining range.",
      "Every hull keeps its own service record across merges and detachments.",
    ],
  },
  {
    id: "charters",
    title: "Fleet charters",
    status: "unearthed",
    date: "2026-12-21",
    summary:
      "Give a fleet a long-running mission. Complete it at a friendly port for a reward and a permanent honor.",
    notes: [
      "Four charters: Beyond the Soundings, A Flag in the Sand, The Spice Run and The Red Pennant.",
      "Collect gold and timber, or experience for every ship.",
      "Honors combine when fleets merge.",
    ],
  },
  {
    id: "coastal-defenses",
    title: "Coastal defenses",
    status: "unearthed",
    date: "2026-12-21",
    summary:
      "Islands gain specialties, and ports build shore batteries that fire on hostile fleets at the end of each turn.",
    notes: [
      "Ironwood forests, fruit groves, silver veins and barrier reefs.",
      "Three defense branches: coastal artillery, harbor barriers and signal corps.",
      "Bombard a coast to silence its guns before you land.",
    ],
  },
  {
    id: "battle-reports",
    title: "Battle reports",
    status: "unearthed",
    date: "2026-12-21",
    summary:
      "Every engagement ends with a debrief: damage and accuracy per ship, sinking times, loot and how the odds swung.",
    notes: [
      "The five most recent reports stay in the log archive.",
      "Charter progress and island defenses have their own illustrated panels.",
    ],
  },
  {
    id: "title-screen",
    title: "The title screen",
    status: "unearthed",
    date: "2026-12-21",
    summary:
      "A main menu to continue, start, load, host or join a campaign, with settings and a how-to-play guide.",
    notes: [
      "Reloading a tab still drops you straight back into your seat.",
      "Failed connections return to the menu with the error and your entries intact.",
      "The in-game menu and the victory screen can return to the main menu.",
    ],
  },
  {
    id: "paintings",
    title: "Oil paintings and sharper touch",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "New original oil paintings for the title and loading screens, composed separately for landscape and portrait screens.",
    notes: [
      "First Light in the Narrows, The Lookout, The Midnight Broadside and Lanterns of Port Mercy.",
      "Choose Hold still in Settings to stop the paintings from drifting.",
      "Map taps now land on the right hex on high-density phone screens.",
    ],
  },
  {
    id: "roadmap",
    title: "The captain's roadmap",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "This map. Follow the trail to see what has shipped, what is being dug up now and what is still buried.",
    notes: [
      "Open it from Roadmap & news on the title screen.",
      "Sites added or changed since your last visit are marked New.",
      "The ship's log lists every update in one place.",
    ],
  },
  {
    id: "land-sieges",
    title: "Land sieges",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Capturing a port is now a campaign of its own. Land a party, keep the camp supplied and hold off relief fleets.",
    notes: [
      "Outposts fall after two advances and naval bases after three. Each fort level adds one more.",
      "Storm the walls to commit extra crew for a second advance in one turn.",
      "Defenders can raise a barricade or lift the siege with a fleet alongside.",
      "Trade, construction and recruitment pause at a port under siege.",
    ],
  },
  {
    id: "fog-salvo",
    title: "Fog Salvo battles",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "A new way to fight. Hide your fleet on a private 8 by 8 chart strewn with reefs, then trade salvos and fire flares to find the enemy.",
    notes: [
      "Damaged ships take up fewer squares.",
      "The smaller fleet fires first and gets three flares instead of two.",
      "Multiplayer turns run on a clock. Solo play has no timer.",
      "Results carry back into the campaign and its battle reports.",
    ],
  },
  {
    id: "standing-orders",
    title: "Standing orders",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Give a fleet standing orders from Automation, and it carries them out every turn until you recall it.",
    notes: [
      "Explorers chart new water, avoid nearby enemies and keep a route home.",
      "Auto resupply sends a supply ship to restock a fleet that runs low.",
      "The ledger shows each fleet's current assignment.",
    ],
  },
  {
    id: "storms",
    title: "Storms",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Storms now sweep the archipelago. Each one is forecast a turn ahead and rages for three turns.",
    notes: [
      "Ships caught in the open face a 40% chance of damage each turn. Shelter beside a port cuts that to 10%.",
      "A storm can cripple a ship but never sinks it.",
      "Warnings appear in your journal and on the selected fleet.",
    ],
  },
  {
    id: "officers",
    title: "Officers and ship names",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Post historical Royal Navy officers to your ships, and give every fleet and ship a name of your own.",
    notes: [
      "Six officers: Nelson, Cook, Pellew, Cochrane, Collingwood and Bligh.",
      "Each has a specialty, from faster reloads to half the storm risk.",
      "Every player can post each officer to one ship. Open Overview, then Captains.",
    ],
  },
  {
    id: "online-play",
    title: "Online matches",
    status: "buried",
    when: "Planned",
    summary:
      "Sail with friends across the internet without running your own server.",
    notes: ["Details will be posted here when digging begins."],
  },
  {
    id: "accounts",
    title: "Captain accounts",
    status: "buried",
    when: "Planned",
    summary:
      "Sign in to keep your captain, campaigns and seats across browsers and devices.",
    notes: ["Details will be posted here when digging begins."],
  },
];

const label: Record<Dig, string> = {
  unearthed: "Unearthed",
  digging: "Digging",
  buried: "Buried",
};
const meaning: Record<Dig, string> = {
  unearthed: "in the game",
  digging: "in progress",
  buried: "planned",
};
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export function when(e: Entry) {
  if (!e.date)
    return e.when ?? (e.status === "digging" ? "In progress" : "Planned");
  const [y, m, d] = e.date.split("-").map(Number);
  return d + " " + months[m - 1] + " " + y;
}
// A site counts as news again when its status changes.
export const signature = (e: Entry) => e.id + ":" + e.status;
export const latest = () =>
  [...entries].reverse().find((e) => e.status === "unearthed") ?? entries[0];

// Map coordinates follow desk.png (1672 × 941). Sites stay inside its parchment.
export const W = 1672,
  H = 941;
export const area = { left: 330, right: 1330, top: 300, bottom: 760 };
type Point = { x: number; y: number };

// Deterministic wobble so the trail looks hand-drawn but never moves between visits.
const wobble = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

// Sites snake across the chart in rows, left to right and back again.
export function layout(n: number) {
  // Past four rows the labels collide, so long voyages widen the rows instead.
  const rows = n <= 5 ? 1 : n <= 10 ? 2 : n <= 18 ? 3 : 4;
  const per = Math.ceil(n / rows);
  const dx = per > 1 ? (area.right - area.left) / (per - 1) : 0;
  const dy = rows > 1 ? (area.bottom - area.top) / (rows - 1) : 0;
  const sites: Point[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / per),
      col = i % per,
      along = row % 2 ? per - 1 - col : col;
    const x = per > 1 ? area.left + along * dx : (area.left + area.right) / 2;
    const y =
      rows > 1
        ? area.top + row * dy
        : (area.top + area.bottom) / 2 + 110 * Math.sin(i * 1.9);
    sites.push({
      x: x + 22 * wobble(i, 1),
      y: y + 26 * wobble(i, 2),
    });
  }
  const spacing = Math.min(dx || 400, dy || 400);
  // span: room for one label, as a percentage of the chart's width.
  return {
    sites,
    radius: Math.min(74, spacing * 0.3),
    span: Math.min(15, ((dx || 400) / W) * 96),
  };
}

const round = (v: number) => Math.round(v * 10) / 10;
// Smooth curve through the points (Catmull-Rom as cubic Béziers), one string per leg.
function legs(p: Point[], closed = false) {
  const at = (i: number) =>
    closed
      ? p[(i + p.length) % p.length]
      : p[Math.max(0, Math.min(p.length - 1, i))];
  const out: string[] = [];
  for (let i = 0; i < (closed ? p.length : p.length - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(
      `C${round(b.x + (c.x - a.x) / 6)} ${round(b.y + (c.y - a.y) / 6)} ` +
        `${round(c.x - (d.x - b.x) / 6)} ${round(c.y - (d.y - b.y) / 6)} ${round(c.x)} ${round(c.y)}`,
    );
  }
  return out;
}
function island(c: Point, r: number, i: number) {
  const ring = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * Math.PI * 2 + wobble(i, 3);
    const s = r * (0.82 + 0.26 * wobble(i, k + 4));
    return { x: c.x + Math.cos(a) * s * 1.25, y: c.y + Math.sin(a) * s * 0.8 };
  });
  return (
    `M${round(ring[0].x)} ${round(ring[0].y)}` + legs(ring, true).join("") + "Z"
  );
}
// The ship marks the voyage so far: just past the last unearthed site.
export function harbor(list: Entry[] = entries) {
  let here = -1;
  list.forEach((e, i) => e.status === "unearthed" && (here = i));
  return here;
}

const icon: Record<Dig, string> = {
  buried:
    '<ellipse cx="32" cy="51" rx="17" ry="4.5" fill="#5a3d22" opacity=".16"/>' +
    '<path d="M17 17C26 27 36 37 47 47" stroke="#9e2418" stroke-width="7.5" stroke-linecap="round" fill="none"/>' +
    '<path d="M47 16C37 27 28 38 17 48" stroke="#b32c1e" stroke-width="7" stroke-linecap="round" fill="none"/>',
  digging:
    '<ellipse cx="30" cy="48" rx="25" ry="8" fill="#7a5a34" opacity=".3"/>' +
    '<path d="M11 41l15 11M26 41L11 52" stroke="#a3261b" stroke-width="4" stroke-linecap="round" opacity=".5"/>' +
    '<ellipse cx="25" cy="47" rx="10" ry="3.6" fill="#2a1a0e"/>' +
    '<path d="M33 51q4-15 12-14q9 1 13 14z" fill="#8a6237" stroke="#3a2414" stroke-width="1.5"/>' +
    '<g class="shovel"><path d="M49 5L41 33" stroke="#6b4423" stroke-width="3.4" stroke-linecap="round"/>' +
    '<path d="M45 5h8" stroke="#6b4423" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M37 31l8 2.2-1.2 9.5q-4.5 3-8.6-2z" fill="#a7afb1" stroke="#2f3436" stroke-width="1.3"/></g>',
  unearthed:
    '<ellipse cx="32" cy="48" rx="28" ry="10" fill="#7a5a34" opacity=".3"/>' +
    '<ellipse cx="32" cy="48" rx="21" ry="7" fill="#24160c"/>' +
    '<path d="M21 34l2.6-13q9-5 19 0L43 34z" fill="#6e3d18" stroke="#2b180b" stroke-width="1.6"/>' +
    '<path d="M21.5 34q10.5-10 21 0z" fill="#f0c246" stroke="#8a6012" stroke-width="1.1"/>' +
    '<path d="M20 34h24v13H20z" fill="#8a4f22" stroke="#2b180b" stroke-width="1.6"/>' +
    '<path d="M26 34v13M38 34v13" stroke="#d1a645" stroke-width="2"/>' +
    '<path d="M30 38h4v4h-4z" fill="#d1a645" stroke="#5a3d12" stroke-width=".8"/>' +
    '<path d="M3 50q4-9 10-6q4-6 9 0z" fill="#8a6237" stroke="#3a2414" stroke-width="1.4"/>' +
    '<path d="M61 50q-4-9-10-6q-4-6-9 0z" fill="#8a6237" stroke="#3a2414" stroke-width="1.4"/>' +
    '<path class="glint" d="M50 12l1.6 4.2 4.2 1.6-4.2 1.6L50 23.6l-1.6-4.2-4.2-1.6 4.2-1.6z" fill="#f6d77a"/>',
};
export const glyph = (s: Dig) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true">${icon[s]}</svg>`;

function rose(x: number, y: number, r: number) {
  const pts = (n: number, big: number, small: number, turn = 0) =>
    Array.from({ length: n * 2 }, (_, k) => {
      const a = (k / (n * 2)) * Math.PI * 2 + turn - Math.PI / 2;
      const s = k % 2 ? small : big;
      return round(x + Math.cos(a) * s) + "," + round(y + Math.sin(a) * s);
    }).join(" ");
  return (
    `<g class="rose"><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="none" stroke="#5a3d22" stroke-width="1.2"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.66}" fill="none" stroke="#5a3d22" stroke-width=".6"/>` +
    `<polygon points="${pts(4, r * 0.62, r * 0.12, Math.PI / 4)}" fill="#8b6a43" opacity=".55"/>` +
    `<polygon points="${pts(4, r, r * 0.16)}" fill="#3a2414"/>` +
    `<text x="${x}" y="${y - r - 8}" text-anchor="middle">N</text></g>`
  );
}

const pct = (v: number, of: number) => round((v / of) * 100) + "%";
const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

let current = 0;
let tab: "site" | "all" = "site";
let fresh = new Set<string>();

function chart() {
  const { sites, radius, span } = layout(entries.length);
  const here = harbor();
  const start = { x: 205, y: sites[0].y + 30 };
  const path = legs([start, ...sites]);
  // Leg k runs from point k to point k + 1; point 0 is the trail's start off the chart.
  const done = path.slice(0, here + 1),
    ahead = path.slice(here + 1);
  const from = here < 0 ? start : sites[here];
  const ahoy =
    here < 0 ? start : (sites[here + 1] ?? { x: from.x + 130, y: from.y - 40 });
  // Sit beside the next leg, nudged toward the middle of the chart and clear of the labels.
  const [mx, my] = [
    from.x + (ahoy.x - from.x) * 0.55,
    from.y + (ahoy.y - from.y) * 0.55,
  ];
  const len = Math.hypot(ahoy.x - from.x, ahoy.y - from.y) || 1;
  let [nx, ny] = [(from.y - ahoy.y) / len, (ahoy.x - from.x) / len];
  if ((W / 2 - mx) * nx + (H / 2 - my) * ny < 0) [nx, ny] = [-nx, -ny];
  const ship = { x: mx + nx * 50, y: my + ny * 50 };
  const move = (p: Point) => `M${round(p.x)} ${round(p.y)}`;
  const svg =
    `<svg class="ink" viewBox="0 0 ${W} ${H}" aria-hidden="true">` +
    sites
      .map((c, i) => {
        const d = island(c, radius, i);
        return (
          `<path d="${d}" class="shoal" transform="translate(${round(c.x)} ${round(c.y)}) scale(1.22) translate(${round(-c.x)} ${round(-c.y)})"/>` +
          `<path d="${d}" class="land"/>`
        );
      })
      .join("") +
    (done.length
      ? `<path class="trail done" d="${move(start)}${done.join("")}"/>`
      : "") +
    (ahead.length
      ? `<path class="trail ahead" d="${move(here < 0 ? start : sites[here])}${ahead.join("")}"/>`
      : "") +
    rose(1352, 168, 52) +
    "</svg>";
  const marks = entries
    .map((e, i) => {
      const p = sites[i];
      return (
        `<button class="site s-${e.status}${fresh.has(signature(e)) ? " fresh" : ""}" data-menu="site-${i}" ` +
        `style="left:${pct(p.x, W)};top:${pct(p.y, H)}" aria-pressed="${i === current}" ` +
        `aria-label="${esc(e.title)}, ${label[e.status].toLowerCase()}, ${esc(when(e))}">` +
        glyph(e.status) +
        `<span class="tag"><b>${esc(e.title)}</b><small>${esc(when(e))}</small></span></button>`
      );
    })
    .join("");
  return (
    `<div class="frame"><div class="sheet" style="--span:${round(span)}"><img src="desk.png" alt="" draggable="false">` +
    svg +
    '<div class="cartouche"><h2 id="atlasTitle">The Captain\u2019s Roadmap</h2>' +
    "<p>Dug-up treasure is in the game. X marks what is still buried.</p></div>" +
    `<i class="here" style="left:${pct(ship.x, W)};top:${pct(ship.y, H)}" title="The voyage so far"></i>` +
    marks +
    "</div></div>"
  );
}

function entryView(i: number) {
  const e = entries[i];
  return (
    `<div class="dig"><p class="stamp s-${e.status}">${glyph(e.status)}` +
    `<span>${label[e.status]} \u00b7 ${e.status === "unearthed" ? "Shipped " : ""}${esc(when(e))}</span></p>` +
    `<h3>${esc(e.title)}</h3><p>${esc(e.summary)}</p>` +
    (e.notes.length
      ? '<ul class="notes">' +
        e.notes.map((n) => `<li>${esc(n)}</li>`).join("") +
        "</ul>"
      : "") +
    '<div class="steps">' +
    `<button data-menu="site-${i - 1}" data-key="prev"${i ? "" : " disabled"}>\u2039 Previous</button>` +
    `<span>Site ${i + 1} of ${entries.length}</span>` +
    `<button data-menu="site-${i + 1}" data-key="next"${i < entries.length - 1 ? "" : " disabled"}>Next \u203a</button>` +
    "</div></div>"
  );
}
// The ship's log reads like a news feed: work underway first, then shipped updates, newest first.
function logView() {
  const group = (title: string, picks: number[]) =>
    picks.length
      ? `<h4>${title}</h4>` +
        picks
          .map((i) => {
            const e = entries[i];
            return (
              `<button class="record s-${e.status}" data-menu="site-${i}">${glyph(e.status)}` +
              `<span><b>${esc(e.title)}${fresh.has(signature(e)) ? " <em>New</em>" : ""}</b>` +
              `<small>${esc(when(e))} \u00b7 ${esc(e.summary)}</small></span></button>`
            );
          })
          .join("")
      : "";
  const pick = (s: Dig) =>
    entries.flatMap((e, i) => (e.status === s ? [i] : []));
  return (
    '<div class="records">' +
    group("Digging now", pick("digging")) +
    group("Still buried", pick("buried")) +
    group("Unearthed", pick("unearthed").reverse()) +
    "</div>"
  );
}
function logbook(node: HTMLElement) {
  const book = node.querySelector(".logbook")!;
  // Redrawing removes the focused button, so hand focus to its counterpart.
  const held = book.contains(document.activeElement)
    ? ((document.activeElement as HTMLElement).dataset.key ?? "site")
    : "";
  book.innerHTML =
    '<div class="segments" role="group" aria-label="Logbook view">' +
    `<button data-menu="logbook-site" data-key="site" aria-pressed="${tab === "site"}">Dig site</button>` +
    `<button data-menu="logbook-all" data-key="all" aria-pressed="${tab === "all"}">Ship\u2019s log</button></div>` +
    (tab === "site" ? entryView(current) : logView());
  book.scrollTop = 0;
  if (held)
    [held, "prev", "next", "site"]
      .map((k) => book.querySelector<HTMLElement>(`[data-key="${k}"]:enabled`))
      .find(Boolean)
      ?.focus({ preventScroll: true });
}

export function renderAtlas(node: HTMLElement, news: Set<string>) {
  fresh = news;
  // Open on the newest change since the last visit, otherwise the latest shipped update.
  const changed = entries.flatMap((e, i) =>
    news.has(signature(e)) ? [i] : [],
  );
  current = changed.at(-1) ?? entries.indexOf(latest());
  tab = "site";
  const key = (["unearthed", "digging", "buried"] as Dig[])
    .map(
      (s) =>
        `<li>${glyph(s)}<span><b>${label[s]}</b> ${meaning[s]}</span></li>`,
    )
    .join("");
  node.innerHTML =
    '<div class="atlasBar"><button class="back" data-menu="main">\u2039 Main menu</button>' +
    `<ul class="key" aria-label="Map key">${key}</ul></div>` +
    `<div class="atlasBody"><div class="chartwrap">${chart()}</div>` +
    '<div class="logbook" role="region" aria-live="polite" aria-label="Logbook"></div></div>';
  logbook(node);
}
export function selectSite(node: HTMLElement, i: number) {
  if (!(i >= 0 && i < entries.length)) return;
  current = i;
  tab = "site";
  node
    .querySelectorAll<HTMLElement>(".site")
    .forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
  revealSite(node, "smooth");
  logbook(node);
}
// Center the selected site when the chart scrolls sideways on narrow screens.
export function revealSite(
  node: HTMLElement,
  behavior: ScrollBehavior = "auto",
) {
  const site = selectedSite(node),
    wrap = node.querySelector<HTMLElement>(".chartwrap")!;
  if (!site || wrap.scrollWidth <= wrap.clientWidth) return;
  const at =
    site.getBoundingClientRect().left - wrap.getBoundingClientRect().left;
  wrap.scrollBy({ left: at - wrap.clientWidth / 2, behavior });
}
export function showLog(node: HTMLElement, view: string) {
  tab = view === "all" ? "all" : "site";
  logbook(node);
}
export const selectedSite = (node: HTMLElement) =>
  node.querySelectorAll<HTMLElement>(".site")[current];
