// Title screen shown on a tab's first load and from the in-game menu.
// It never talks to the server itself: every choice ends in launch(message, host).
import { hall, honors } from "./honors.js";
import { exerciseMenu, refreshExercise } from "./exercise.js";
import { soundSettings } from "../audio/audio.js";
import { options as settingsList, settings } from "../../game/core/campaign.js";
import { factions } from "../../game/core/world.js";
import { esc, help, icon } from "../ui/ui.js";
import { table } from "../render/table.js";
import { entries, latest, renderAtlas, signature } from "./roadmap.js";

export type MenuSave = {
  host: string;
  code: string;
  key: string;
  seat: number;
  turn?: number;
  private: boolean;
};
type Options = {
  offline: boolean;
  saves: () => MenuSave[];
  launch: (msg: Record<string, unknown>, host: string) => void;
};
type View =
  | "main"
  | "new"
  | "load"
  | "host"
  | "join"
  | "settings"
  | "help"
  | "honors"
  | "simulator"
  | "roadmap";

const scenes = [
  {
    art: "passage",
    title: "First light in the Narrows",
    line: "A corsair frigate clears the channel on the last of the ebb.",
  },
  {
    art: "watch",
    title: "The lookout",
    line: "From the old battery, a captain counts the sails in the strait.",
  },
  {
    art: "broadside",
    title: "The midnight broadside",
    line: "A flash of gunfire gives away the flagship’s position.",
  },
];
const HOLD = 15000;

let options: Options;
let view: View = "main";
let notice = "";
let scene = 0;
let timer = 0;
let open = false;
// Move focus between screens only for keyboard captains; a mouse click shouldn't draw rings.
let keyboard = false;
const form: Record<string, string> = {};
const root = () => document.getElementById("menu")!;
const atlas = () => root().querySelector<HTMLElement>(".atlas")!;
const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};
export const captainName = () =>
  store.get("blackwake-name") || "Captain Morgan";
// Roadmap entries as of the last visit, so new or changed ones can be flagged.
// Returns null before the first visit, when nothing counts as news yet.
const SEEN = "blackwake-roadmap-seen";
function unseen() {
  const raw = store.get(SEEN);
  if (raw === null) return null;
  const seen = new Set(raw.split(" "));
  return entries.filter((e) => !seen.has(signature(e)));
}
const still = () =>
  store.get("blackwake-backdrop") === "still" ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initMenu(o: Options) {
  options = o;
  const node = root();
  node.innerHTML =
    '<div class="backdrop" aria-hidden="true"></div><div class="tide" aria-hidden="true"></div>' +
    '<main class="helm" aria-label="Main menu"><div class="mark"><h1>Blackwake</h1>' +
    "<p>Corsairs of the Archipelago</p></div>" +
    '<div class="deck"></div><footer class="edition"></footer></main>' +
    '<figure class="plate"><figcaption></figcaption><div class="gallery"></div></figure>' +
    '<section class="atlas" aria-labelledby="atlasTitle" hidden></section>';
  node.addEventListener("click", (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>("[data-menu]")
      ?.dataset.menu;
    if (act) choose(act);
  });
  node.addEventListener("input", (e) => {
    const field = e.target as HTMLInputElement;
    if (!field.name) return;
    form[field.name] = field.value;
    if (view === "simulator" && field.form) refreshExercise(field.form);
    if (view === "new") {
      const summary = node.querySelector(".ruleSummary");
      if (summary) summary.textContent = rulesSummary();
    }
    if (field.name === "name") store.set("blackwake-name", field.value.trim());
  });
  node.addEventListener("submit", (e) => {
    e.preventDefault();
    choose((e.target as HTMLFormElement).dataset.submit!);
  });
  node.addEventListener("keydown", () => (keyboard = true));
  // On the document, so Escape still works after a redrawn button takes focus with it.
  document.addEventListener("keydown", (e) => {
    if (open && e.key === "Escape" && view !== "main") go("main");
  });
  node.addEventListener("pointerdown", () => (keyboard = false));
}
export const isMenuOpen = () => open;
export function openMenu(error = "") {
  notice = error;
  if (!open) view = "main";
  open = true;
  root().hidden = false;
  document.body.classList.add("titled");
  show(scene, true);
  draw();
}
export function closeMenu() {
  open = false;
  clearInterval(timer);
  root().hidden = true;
  document.body.classList.remove("titled");
}
// Failures return to the screen the captain launched from, with fields intact.
export function menuError(error: string) {
  const from = view;
  openMenu(error);
  view = from;
  draw();
}

export function openSetup() {
  go("new");
  root().querySelector(".campaignOptions")?.setAttribute("open", "");
}
function go(next: View) {
  view = next;
  notice = "";
  draw();
}
function show(n: number, restart = false) {
  scene = (n + scenes.length) % scenes.length;
  const back = root().querySelector(".backdrop")!;
  const s = scenes[scene];
  const layer = document.createElement("picture");
  layer.className = still() ? "scene held" : "scene";
  layer.innerHTML =
    `<source media="(orientation: portrait)" srcset="images/paintings/${s.art}-portrait.webp">` +
    `<img alt="" src="images/paintings/${s.art}.webp">`;
  const img = layer.querySelector("img")!;
  // Keep the previous painting visible while the next one downloads.
  img.onload = () => {
    if (back.lastElementChild !== layer) return;
    const old = [...back.children].filter((v) => v !== layer);
    layer.classList.add("shown");
    setTimeout(() => old.forEach((v) => v.remove()), still() ? 0 : 2600);
  };
  img.onerror = () => layer.remove();
  back.append(layer);
  root().querySelector("figcaption")!.innerHTML =
    "<b>" + s.title + "</b><span>" + s.line + "</span>";
  root().querySelector(".gallery")!.innerHTML = scenes
    .map(
      (v, j) =>
        `<button data-menu="scene-${j}" aria-label="Show ${v.title}"${j === scene ? ' aria-current="true"' : ""}></button>`,
    )
    .join("");
  if (restart || !still()) {
    clearInterval(timer);
    if (!still()) timer = window.setInterval(() => show(scene + 1), HOLD);
  }
}

function choose(act: string) {
  const [kind, arg] = act.split("-");
  const n = Number(arg);
  const here = location.host;
  switch (kind) {
    case "scene":
      show(n, true);
      return;
    case "exercise": {
      const setup = root().querySelector<HTMLFormElement>(
        'form[data-submit="exercise"]',
      )!;
      options.launch(
        { type: "exercise", ...Object.fromEntries(new FormData(setup)) },
        here,
      );
      return;
    }
    case "replay": {
      const v = honors()[n];
      if (v?.seed === undefined) return;
      Object.assign(form, v.rules, { seed: String(v.seed) });
      openSetup();
      return;
    }
    case "solo":
      if (
        form.seed &&
        (!/^\d{1,10}$/.test(form.seed) || Number(form.seed) > 4294967295)
      ) {
        notice = "Enter a map seed between 0 and 4294967295 or leave it blank.";
        draw();
        return;
      }
      options.launch(
        {
          type: "solo",
          seat: n,
          name: captainName(),
          rules: settings(form),
          seed: form.seed ? Number(form.seed) : undefined,
        },
        here,
      );
      return;
    case "continue":
    case "resume": {
      const save = options.saves()[kind === "continue" ? 0 : n];
      if (save)
        options.launch(
          { type: "resume", code: save.code, key: save.key },
          options.offline ? here : save.host,
        );
      return;
    }
    case "submit": {
      const password = form.password ?? "";
      const code = (form.code ?? "").trim().toUpperCase();
      const address = (form.address ?? here)
        .trim()
        .replace(/^https?:\/\//, "")
        .replace(/\/$/, "");
      const problem =
        password.length < 6
          ? "Enter a match password of at least 6 characters."
          : arg === "join" && !/^[\w.-]+(:\d{1,5})?$/.test(address)
            ? "Enter the host as a hostname or IP, with an optional port."
            : arg === "join" && code.length !== 6
              ? "Enter the 6-character match code from your host."
              : "";
      if (problem) {
        notice = problem;
        draw();
        return;
      }
      options.launch(
        { type: arg, name: captainName(), password, code },
        arg === "join" ? address : here,
      );
      return;
    }
    case "map":
      table.active = arg === "chart";
      store.set("blackwake-map", arg === "chart" ? "chart" : "sea");
      draw();
      return;
    case "backdrop":
      store.set("blackwake-backdrop", arg);
      show(scene, true);
      draw();
      return;
    default:
      go(kind as View);
  }
}

const menuMark: Record<string, string> = {
  continue: "next",
  new: "fleet",
  load: "log",
  simulator: "sword",
  honors: "crown",
  host: "ports",
  join: "multi",
  roadmap: "routes",
  settings: "settings",
  help: "help",
  signin: "hp",
};
const item = (act: string, label: string, note = "", disabled = false) =>
  `<button class="item" data-menu="${act}"${disabled ? " disabled" : ""}>${icon(menuMark[act])}<span>${label}</span>${note ? "<small>" + note + "</small>" : ""}</button>`;
const field = (name: string, label: string, value: string, extra = "") =>
  `<label>${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
const pennant = (seat: number) =>
  `<i class="pennant" style="--flag:${factions[seat].color}"></i>`;
const choice = (act: string, label: string, on: boolean) =>
  `<button data-menu="${act}" aria-pressed="${on}">${label}</button>`;
const remote =
  "<p>This browser edition plays solo against computer captains. To sail with friends, download the source and run <b>npm run host</b>. The README explains how.</p>";

function rulesSummary() {
  const r = settings(form);
  return [
    settingsList.difficulty[r.difficulty],
    settingsList.goal[r.goal],
    r.economy === "advanced" ? "Advanced economy" : "Standard economy",
  ].join(" · ");
}
function campaignOptions() {
  const labels = {
    difficulty: "Rival difficulty",
    economy: "Economy",
    events: "Story events",
    goal: "Victory",
    pace: "Production pace",
    density: "Island density",
    weather: "Storms",
    resources: "Starting reserves",
  };
  const chosen = settings(form);
  const controls = (Object.keys(labels) as (keyof typeof labels)[])
    .map(
      (key) =>
        `<label>${labels[key]}<select name="${key}">${Object.entries(
          settingsList[key],
        )
          .map(
            ([id, label]) =>
              `<option value="${id}" ${chosen[key] === id ? "selected" : ""}>${label}</option>`,
          )
          .join("")}</select></label>`,
    )
    .join("");
  return `<details class="campaignOptions" ${notice ? "open" : ""}><summary>Campaign rules &amp; map seed<span class="ruleSummary">${rulesSummary()}</span></summary>${controls}
 ${field("seed", "Map seed", form.seed ?? "", 'placeholder="Random" inputmode="numeric" maxlength="10"')}
 <p>Cadet rivals expand slowly. Admirals found ports more often, field larger fleets and avoid poor odds. All captains start with the same reserves. Production pace affects ships and crew. Eliminate every rival to win under any rule.</p></details>`;
}
function roadmapNote() {
  const news = unseen()?.length;
  return news
    ? news + (news === 1 ? " update" : " updates") + " since your last visit"
    : "Latest · " + latest().title;
}
// Pause the title gallery while the archive is open.
function chartRoadmap() {
  const map = atlas(),
    on = view === "roadmap";
  const opening = on && map.hidden;
  if (!on && !map.hidden) show(scene, true);
  map.hidden = !on;
  root().classList.toggle("charting", on);
  if (opening) {
    clearInterval(timer);
    renderAtlas(map, new Set((unseen() ?? []).map(signature)));
    store.set(SEEN, entries.map(signature).join(" "));
  }
  if (opening && keyboard) map.querySelector("button")?.focus();
  return on;
}

function draw() {
  if (chartRoadmap()) return;
  const saves = options.saves();
  const last = saves[0];
  const name = captainName();
  let body = "";
  switch (view) {
    case "main":
      body =
        '<div class="list">' +
        (last
          ? item(
              "continue",
              "Continue",
              factions[last.seat].name +
                ", " +
                (last.turn ? "turn " + last.turn : "in the lobby"),
            )
          : "") +
        item("new", "New campaign") +
        item("load", "Load campaign") +
        item("simulator", "Battle simulator") +
        item("honors", "Hall of Fame") +
        '</div><div class="list">' +
        item("host", "Host a match") +
        item("join", "Join a match") +
        '</div><div class="list">' +
        item("roadmap", "Roadmap & news", roadmapNote()) +
        item("settings", "Settings") +
        item("help", "How to play") +
        item(
          "signin",
          "Sign in",
          "Captain accounts arrive in a later update",
          true,
        ) +
        "</div>";
      break;
    case "honors":
      body = hall();
      break;
    case "simulator":
      body = exerciseMenu(form);
      break;
    case "new":
      body =
        "<h2>New campaign</h2><p>Set the rules, then choose a faction to sail. Computer captains take the remaining seats.</p>" +
        field(
          "name",
          "Captain name",
          name,
          'maxlength="20" autocomplete="nickname"',
        ) +
        campaignOptions() +
        '<div class="choices">' +
        factions
          .map(
            (f, j) =>
              `<button class="pick" data-menu="solo-${j}">${pennant(j)}<span>${f.name}<small>${f.perk}. Sails from ${f.home}.</small></span></button>`,
          )
          .join("") +
        "</div>";
      break;
    case "load":
      body =
        "<h2>Load campaign</h2>" +
        (saves.length
          ? (options.offline
              ? "<p>Campaigns saved in this browser.</p>"
              : "<p>Recent seats from this browser. The server that hosted a campaign must be running to resume it.</p>") +
            '<div class="choices">' +
            saves
              .map(
                (v, j) =>
                  `<button class="pick" data-menu="resume-${j}">${pennant(v.seat)}<span>${factions[v.seat].name}<small>${
                    (v.turn ? "Turn " + v.turn : "Lobby") +
                    (v.private
                      ? ", private match " + esc(v.code)
                      : ", solo campaign") +
                    (!options.offline && v.host !== location.host
                      ? " on " + esc(v.host)
                      : "")
                  }</small></span></button>`,
              )
              .join("") +
            "</div>"
          : "<p>No campaigns saved in this browser yet. Start one and it will appear here.</p>" +
            '<button class="gold wide" data-menu="new">New campaign</button>');
      break;
    case "host":
      body =
        "<h2>Host a match</h2>" +
        (options.offline
          ? remote
          : "<p>Open a private lobby for up to four captains. Share this server\u2019s address, the match code and the password. Empty seats become computer captains when you start.</p>" +
            '<form data-submit="submit-host">' +
            field(
              "name",
              "Captain name",
              name,
              'maxlength="20" autocomplete="nickname"',
            ) +
            field(
              "password",
              "Match password",
              form.password ?? "",
              'type="password" maxlength="100" placeholder="At least 6 characters" autocomplete="new-password"',
            ) +
            '<button class="gold wide">Create match</button></form>');
      break;
    case "join":
      body =
        "<h2>Join a match</h2>" +
        (options.offline
          ? remote
          : "<p>Ask your host for their address, match code and password.</p>" +
            '<form data-submit="submit-join">' +
            field(
              "name",
              "Captain name",
              name,
              'maxlength="20" autocomplete="nickname"',
            ) +
            field(
              "address",
              "Host address",
              form.address ?? location.host,
              'spellcheck="false"',
            ) +
            field(
              "code",
              "Match code",
              form.code ?? "",
              'maxlength="6" placeholder="6 characters" spellcheck="false" autocapitalize="characters"',
            ) +
            field(
              "password",
              "Match password",
              form.password ?? "",
              'type="password" maxlength="100"',
            ) +
            '<button class="gold wide">Join match</button></form>');
      break;
    case "settings": {
      const motion = store.get("blackwake-backdrop") !== "still";
      body =
        "<h2>Settings</h2><p>Changes save in this browser right away.</p>" +
        soundSettings() +
        field(
          "name",
          "Captain name",
          name,
          'maxlength="20" autocomplete="nickname"',
        ) +
        '<div class="setting">Campaign map opens on<div class="segments">' +
        choice("map-sea", "Open sea", !table.active) +
        choice("map-chart", "Captain\u2019s chart", table.active) +
        "</div></div>" +
        '<div class="setting">Title screen paintings<div class="segments">' +
        choice("backdrop-moving", "Drift and rotate", motion) +
        choice("backdrop-still", "Hold still", !motion) +
        "</div></div>";
      break;
    }
    case "help":
      body = '<h2>How to play</h2><div class="handbook">' + help + "</div>";
      break;
  }
  const deck = root().querySelector(".deck")!;
  deck.innerHTML =
    (view === "main"
      ? ""
      : '<button class="back" data-menu="main">\u2039 Main menu</button>') +
    (notice ? '<p class="notice" role="alert">' + esc(notice) + "</p>" : "") +
    '<div class="view">' +
    body +
    "</div>";
  deck.classList.toggle("sub", view !== "main");
  const changed = deck.getAttribute("data-view") !== view;
  deck.setAttribute("data-view", view);
  if (changed) deck.scrollTop = 0;
  if (view === "simulator") refreshExercise(deck.querySelector("form")!);
  root().querySelector(".edition")!.textContent = options.offline
    ? "Browser edition. Campaigns save on this device."
    : "Connected to " + location.host;
  if (keyboard)
    deck
      .querySelector<HTMLElement>(
        view === "main" ? ".item:enabled" : ".pick, input, .gold, .view button",
      )
      ?.focus({ preventScroll: true });
}
