import {
  navyList,
  navyEditor,
  editNavy,
  type NavyDraft,
} from "./ui/screens/navies.js";
import { navyOf, groupName } from "../game/fleet/navies.js";
import { type Admiral } from "../game/fleet/captains.js";
import { initLogbook } from "./ui/widgets/logbook.js";
import { record, result, summary as finalStats } from "./menu/honors.js";
import { playCues, liveCues, campaignCues, sound } from "./audio/effects.js";
import {
  initSound,
  battleMusic,
  shoreSound,
  soundSettings,
} from "./audio/audio.js";
import { whaleNote } from "./render/shores.js";
import { course, incoming, phase } from "../game/environment/weather.js";
import {
  rescueNotice,
  recoveryList,
  returnNotice,
  automation,
  fogSalvo,
  plot,
  resetPlot,
} from "./ui/screens/orders.js";
import { debrief, reportLink } from "./ui/screens/admiralty.js";
import type { BattleReport } from "../game/combat/reports.js";
import { site, battery } from "../game/islands/strategy.js";
import {
  inspect,
  fleetBadge,
  hullName,
  type FleetPage,
} from "./ui/screens/fleet.js";
import { isTech, shipRank, fittings } from "../game/fleet/refit.js";
import {
  objective,
  options as campaignOptions,
  defaults,
} from "../game/core/campaign.js";
import { dispatchView } from "./ui/screens/dispatch.js";
import { diplomacy, ranking } from "./ui/screens/embassy.js";
import { peaceful } from "../game/diplomacy/diplomacy.js";
import { powderFor } from "../game/islands/economy.js";
import { academy } from "./ui/screens/academy.js";
import {
  admiralty,
  commandView,
  rememberSections,
} from "./ui/screens/workshop.js";
import { newDraft } from "./ui/screens/harbor.js";
import { rank, designs, canBuild } from "../game/islands/colony.js";
import { amount } from "./ui/widgets/resources.js";
import { layerMark } from "./render/layers.js";
import { table, compactMap, tools, logistics, status } from "./render/table.js";
import {
  type Game,
  type Arena,
  weatherAt,
  sailingCost,
  type Kind,
  LIMIT,
  type Fleet,
  stats,
  has,
  ports,
  openPorts,
  besieging,
  blockaded,
  fleet,
  land,
  at,
  vessel,
  dist,
  guard,
  approach,
  odds,
  factions,
  canMove,
  rating,
  paths as findPaths,
} from "../game/core/world.js";
import {
  assets,
  draw,
  battle,
  canvas,
  pan,
  zoom,
  focus,
  focusStorm,
  mini,
  miniPan,
  overview,
  camera,
  locate,
  sail,
  underway,
} from "./render/map.js";
import {
  icon,
  esc,
  button,
  rowItem,
  hint,
  header,
  shipCard,
  surveyNotice,
  islandPanel,
  help,
  manage,
  battleHud,
  type PortTab,
} from "./ui/ui.js";

import {
  aim,
  helm,
  refresh,
  reset,
  pick,
  select,
  selectAll,
  dragSelect,
  frameBattle,
  findFlag,
  view,
  navigate,
  magnify,
} from "./render/helm.js";
import { LocalSocket } from "./net/local.js";
import {
  initMenu,
  openSetup,
  openMenu,
  closeMenu,
  menuError,
  isMenuOpen,
} from "./menu/menu.js";
// Static hosting (GitHub Pages) marks the page offline and runs the engine here.
const offline = document.documentElement.hasAttribute("data-offline");
// Server snapshots are immutable between orders. Hovering can reuse a flood fill.
const reachCache = new WeakMap<Fleet, Map<number, number[]>>();
function paths(g: Game, s: Fleet) {
  if (!reachCache.has(s)) reachCache.set(s, findPaths(g, s));
  return reachCache.get(s)!;
}
type State = {
  game?: Game;
  seat: number;
  host: number;
  private: boolean;
  finishedSeed?: number;
  key: string;
  code: string;
  seats: ({ name: string; online: boolean } | null)[];
};
const el = (id: string) => document.getElementById(id)!;
let navyDraft: NavyDraft;
let foldedSurvey: number | undefined;
let state: State,
  g: Game,
  i = 0,
  shipId: number | undefined,
  hover = -1;
let socket: WebSocket,
  modal = "",
  draft = newDraft(),
  inspector = inspect(),
  portTab: PortTab = "overview",
  target = -1,
  notice = 0,
  auto = true,
  connected = false,
  // True from a title-screen launch (or reload resume) until the first snapshot.
  pending = false;
let review: BattleReport | undefined;
let aftermath: { arena: Arena; started: number; remaining: number } | undefined;
function openReport(report: BattleReport, arena?: Arena) {
  review = report;
  aftermath = undefined;
  if (
    arena &&
    report.manual &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    helm.start = helm.mouse = undefined;
    helm.selected = [];
    arena.fx = [];
    for (const u of arena.units) {
      const h = report.sides[u.side].ships[u.slot];
      if (u.hp > 0 && !h.end)
        arena.fx.push({ x: u.x, y: u.y, hit: true, t: 0.85 });
      u.hp = h.end;
      if (h.lostAt !== undefined) u.sankAt = 150 - h.lostAt;
    }
    arena.shots = [];
    aftermath = {
      arena,
      started: performance.now(),
      remaining: 150 - report.seconds,
    };
  }
}
function reportButton() {
  const button = el("overlay").querySelector("button");
  if (!button) return;
  const label = g.duel
    ? "Next battle · " +
      Math.max(0, Math.ceil((g.duel.deadline - Date.now()) / 1000)) +
      "s"
    : modal === "win"
      ? "Campaign result"
      : modal === "log"
        ? "Back to log"
        : "Return to map";
  if (button.textContent !== label) button.textContent = label;
}
function closeReport() {
  review = undefined;
  aftermath = undefined;
  render();
}
type Save = {
  host: string;
  code: string;
  key: string;
  seat: number;
  turn?: number;
  private: boolean;
};
const saves = (): Save[] =>
  JSON.parse(localStorage.getItem("blackwake-saves") || "[]");
function remember() {
  const save = {
    host,
    code: state.code,
    key: state.key,
    seat: i,
    turn: g?.turn,
    private: state.private,
  };
  const others = saves().filter(
    (v) => v.code !== save.code || v.host !== host || v.key !== save.key,
  );
  localStorage.setItem(
    "blackwake-saves",
    JSON.stringify([save, ...others].slice(0, 12)),
  );
}
let host = sessionStorage.getItem("host") || location.host;
const selected = () => g && vessel(g, shipId);
const mine = () => (selected()?.owner === i ? selected() : undefined);
function toast(msg: string) {
  el("toast").textContent = msg;
  el("toast").classList.add("show");
  clearTimeout(notice);
  notice = window.setTimeout(() => el("toast").classList.remove("show"), 3600);
}
function send(type: string, fields: object = {}) {
  if (!connected) {
    toast("Server disconnected.");
    return;
  }
  socket.send(JSON.stringify({ type, ...fields }));
}
function choose(s?: Fleet, center = false) {
  shipId = s?.id;
  if (s && center) focus(s.p);
  modal = "";
  hover = -1;
  render();
}
let drill: Record<string, unknown> | undefined;
function connect(first?: object) {
  if (socket) {
    socket.onclose = null;
    socket.close();
  }
  connected = false;
  const u = new URL(
    (location.protocol === "https:" ? "wss://" : "ws://") + host,
  );
  socket =
    offline || drill
      ? (new LocalSocket() as unknown as WebSocket)
      : new WebSocket(u);
  socket.onopen = () => {
    connected = true;
    const resume = sessionStorage.getItem("seat");
    socket.send(
      JSON.stringify(
        first ??
          (resume
            ? { type: "resume", ...JSON.parse(resume) }
            : { type: "solo", name: "Captain Morgan" }),
      ),
    );
  };
  socket.onclose = (e) => {
    connected = false;
    draft.launching = false;
    if (pending) {
      pending = false;
      sessionStorage.removeItem("seat");
      menuError(
        e.code === 4001
          ? "That campaign is open in another tab."
          : "Cannot reach " + host + ". Check that its server is running.",
      );
      return;
    }
    if (e.code === 4001) {
      auto = false;
      el("loading").style.display = "grid";
      el("loading").textContent = "This seat is open in another tab.";
      return;
    }
    if (!state && !first && host !== location.host) {
      sessionStorage.removeItem("seat");
      host = location.host;
      connect();
      return;
    }
    if (auto && !first) {
      toast("Connection lost. Reconnecting…");
      setTimeout(() => connect(), 2000);
    } else {
      toast("Cannot reach that host. Returning to your server.");
      host = sessionStorage.getItem("host") || location.host;
      connect();
    }
  };
  socket.onmessage = (e) => {
    const data = JSON.parse(e.data);
    if (data.error) {
      // A campaign chosen on the title screen failed to open: go back there.
      if (pending) {
        pending = false;
        socket.onclose = null;
        socket.close();
        sessionStorage.removeItem("seat");
        menuError(data.error);
        return;
      }
      if (draft.launching) {
        draft.launching = false;
        panel();
      }
      if (first) {
        host = sessionStorage.getItem("host") || location.host;
        connect();
      } else if (!state) {
        sessionStorage.removeItem("seat");
        send("solo", { name: "Captain Morgan" });
      }
      toast(data.error);
      return;
    }
    if (data.live) {
      if (g?.duel) {
        playCues(liveCues(g.duel.live, data.live));
        g.duel.live = data.live;
      }
      return;
    }
    const fresh = data.code !== state?.code || (!g && data.game);
    const previous = fresh ? undefined : g;
    if (fresh) foldedSurvey = undefined;
    state = data;
    i = state.seat;
    g = data.game;
    const duel = g?.duel;
    battleMusic(!!(duel?.live || duel?.salvo));
    if (previous && g) playCues(campaignCues(previous, g, i));
    if (g && previous && modal === "island" && draft.launching) {
      const port = land(g, target);
      if (port?.lastJob !== land(previous, target)?.lastJob) {
        draft.launching = false;
        draft.ships = [];
        toast("Shipyard order placed at " + port!.name);
      }
    }
    const current = selected();
    const before = previous && vessel(previous, current?.id);
    if (current && before && modal === "manage") {
      const prior = before.members[inspector.slot];
      const slot = current.members.findIndex((h) => h.serial === prior?.serial);
      inspector.slot = Math.max(0, slot);
    }
    // Feedback follows the server-confirmed hull, even if another was selected in transit.
    const promoted =
      current?.owner === i && before
        ? current.members.find((h) => {
            const prior = before.members.find((v) => v.serial === h.serial);
            return prior && shipRank(h) > shipRank(prior);
          })
        : undefined;
    const upgraded = promoted?.tech?.at(-1);
    if (promoted && upgraded)
      toast(
        hullName(promoted) +
          " · " +
          fittings[upgraded].name +
          " installed · Rank " +
          shipRank(promoted),
      );
    sail(previous, g);
    if (g?.duel?.live) {
      if (previous?.duel?.live) return;
      reset(
        g.duel.live,
        g.duel.ids.findIndex((id) => vessel(g, id)?.owner === i),
      );
    }
    if (!g?.practice) {
      sessionStorage.setItem(
        "seat",
        JSON.stringify({ code: state.code, key: state.key }),
      );
      sessionStorage.setItem("host", host);
      remember();
    }
    pending = false;
    el("loading").style.display = "none";
    if (fresh) {
      modal = "";
      review = aftermath = undefined;
      const home = g && ports(g, i)[0];
      const s =
        (g && fleet(g, i).find((v) => !home || dist(v.p, home.p) <= 4)) ||
        (g && fleet(g, i)[0]);
      shipId = s?.id;
      if (s) focus(s.p);
    }
    if (!g) {
      shoreSound(0);
      modal = "lobby";
      render();
      return;
    }
    if (previous && g.log[0] !== previous.log[0]) {
      const notice = g.log.find(
        (line) => line.includes(" · Siege of ") && !previous.log.includes(line),
      );
      if (notice && modal !== "island") toast(notice);
    }
    if (
      g.pacts?.some(
        (v) =>
          v.pending &&
          v.to === i &&
          !previous?.pacts?.some(
            (w) => w.pending && w.to === i && v.from === w.from,
          ),
      )
    )
      toast("Treaty offer received · Open Diplomacy");
    const office = g.players[i],
      priorOffice = previous?.players[i];
    if (
      office.dispatch &&
      !office.dispatch.funded &&
      office.dispatch.opened !== priorOffice?.dispatch?.opened
    )
      toast("New dispatch · Open the captain’s log");
    else if (
      office.chronicle?.[0] &&
      office.chronicle[0].text !== priorOffice?.chronicle?.[0]?.text
    )
      toast(office.chronicle[0].text);
    if (previous?.discovery && !g.discovery) {
      const resultLine = g.log.find(
        (line) =>
          line.includes(" won the race to ") ||
          line.includes(" has been salvaged."),
      );
      if (resultLine && !previous.log.includes(resultLine)) toast(resultLine);
    }
    const latest = g.reports?.[0];
    if (!previous?.duel?.salvo || !g.duel?.salvo) resetPlot();
    if (g.duel?.live || g.duel?.salvo) review = aftermath = undefined;
    else if (previous && latest && latest.id !== previous.reports?.[0]?.id) {
      modal = "";
      hover = -1;
      openReport(
        latest,
        previous.duel?.ids.includes(latest.id) ? previous.duel.live : undefined,
      );
    }
    if (g.duel) modal = "";
    if (g.winner !== undefined) {
      modal = "win";
      record(
        result(g, i, JSON.stringify([host, state.code, i]), state.finishedSeed),
      );
    }
    if (shipId && !selected()) {
      shipId = fleet(g, i)[0]?.id;
      if (modal === "manage" || modal === "automation") modal = "";
    }
    render();
    if (
      promoted &&
      upgraded &&
      current?.members[inspector.slot] === promoted &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      document
        .querySelectorAll(
          `.shipTitle .insignia, .manifest [aria-pressed=true] .insignia, .techNode[data-act="tech-${upgraded}"], .ship .insignia`,
        )
        .forEach((node) =>
          node.animate(
            [
              { boxShadow: "0 0 0 transparent" },
              {
                backgroundColor: "#ffdd8e",
                color: "#152221",
                boxShadow: "0 0 22px #ffca60",
              },
              { boxShadow: "0 0 0 transparent" },
            ],
            { duration: 1250 },
          ),
        );
    }
  };
}
compactMap.addEventListener("change", () => {
  table.folded =
    compactMap.matches || localStorage.getItem("blackwake-mini") === "folded";
  if (document.getElementById("controls")) render();
});
function render() {
  if (!state) return;
  let html = "";
  if (g?.duel?.live) {
    html =
      battleHud(g, g.duel.live, helm.side) +
      (g.practice ? button("mainMenu", "Exit practice", "leaveExercise") : "");
  } else if (g) {
    html = header(
      g,
      i,
      state.seats[i]!.name,
      state.private ? state.code : "",
      table.ledger,
    );
    const s = selected();
    if (s) html += shipCard(g, i, s);
    const line = g.paused
      ? "Waiting for the battle to end"
      : g.players[i].done
        ? "Waiting for other captains"
        : !s
          ? "Select a ship or island"
          : s.owner !== i
            ? "Enemy vessel"
            : besieging(g, s)
              ? "Open the island to command the siege"
              : s.route
                ? blockaded(g, s.route)
                  ? "Trade suspended by siege"
                  : "Trading automatically"
                : s.escort
                  ? "Escorting merchant"
                  : !canMove(s)
                    ? s.food < stats(s).burn
                      ? "Resupply this ship"
                      : "Movement spent"
                    : has(s, "supply")
                      ? "Sail alongside a ship to supply it"
                      : "Select a highlighted hex to sail";
    html +=
      '<div class="guidance">' +
      icon("mouse") +
      "<span>" +
      line +
      "</span><em>Click a fleet or port to zoom in</em></div>";
  }
  const scroll = el("ledger")?.scrollTop ?? 0;
  const campaign = !!g && !g.duel?.live;
  document.body.classList.toggle("onPaper", campaign && table.active);
  document.body.classList.toggle("campaign", campaign);
  if (campaign) {
    html += tools(g, i);
    if (
      !table.ledger &&
      !g.paused &&
      g.discovery &&
      foldedSurvey !== g.discovery.announced
    )
      html += surveyNotice(g);
    if (table.ledger) html += logistics(g, i, selected());
    if (g.paused)
      html += '<div class="paused">Campaign paused · Battle in progress</div>';
  }
  const focused = document.activeElement;
  const action =
    focused instanceof HTMLButtonElement &&
    focused.closest("#controls") &&
    focused.matches(":focus-visible")
      ? focused.dataset.act
      : undefined;
  el("hud").innerHTML = html;
  if (action)
    document
      .querySelector<HTMLButtonElement>(`#controls [data-act="${action}"]`)
      ?.focus({ preventScroll: true });
  if (el("ledger")) el("ledger").scrollTop = scroll;
  panel();
}
document.addEventListener("input", (e) => {
  const field = e.target;
  if (field instanceof HTMLInputElement && field.id === "threshold")
    el("level").textContent = field.value + "%";
});
function show(id: string, n = -1) {
  if (id === "island" && (modal !== id || target !== n)) {
    portTab = "overview";
    draft = newDraft(land(g, n));
  }
  modal = id;
  target = n;
  panel();
}
function panel() {
  document.body.classList.toggle("reviewing", !!review);
  el("hud").inert = !!(review || modal || (g?.duel && !g.duel.live));
  if (review) {
    const overlay = el("overlay");
    if (!overlay.querySelector('[data-battle="' + review.id + '"]')) {
      overlay.innerHTML =
        '<div class="veil reportVeil' +
        (aftermath ? " afterBattle" : "") +
        '"><article class="port debrief" role="dialog" aria-label="Battle report" data-battle="' +
        review.id +
        '">' +
        debrief(review, i) +
        "</article></div>";
      overlay
        .querySelector<HTMLButtonElement>("button")
        ?.focus({ preventScroll: true });
    }
    reportButton();
    return;
  }
  let title = "",
    body = "",
    wide = false,
    locked = false;
  const s = mine(),
    o = g && land(g, target);
  const hostPlayer = i === state.host;
  if (g?.duel && !g.duel.live) {
    if (g.duel.ids.some(underway)) {
      el("overlay").innerHTML = "";
      return;
    }
    const d = g.duel,
      ships = d.ids.map((id) => vessel(g, id)!),
      me = ships.find((v) => v.owner === i),
      enemy = ships.find((v) => v !== me)!;
    if (d.salvo && me) {
      el("overlay").innerHTML = fogSalvo(
        d.salvo,
        ships.indexOf(me),
        enemy,
        !!g.practice,
      );
      return;
    }
    title = g.practice ? "Practice · Battle stations" : "Battle stations";
    locked = true;
    body =
      '<div class="matchup engagement">' +
      ships
        .map((v) => {
          const n = v.members.length,
            t = stats(v);
          return `<div><small>${v.owner === i ? "Your fleet" : g.practice ? "Computer" : esc(factions[v.owner].name)}</small>
        <strong>${esc(v.name)}</strong><span>${n} ${n === 1 ? "ship" : "ships"} · ${t.hp} hull</span><span>${t.power} power</span></div>`;
        })
        .join("") +
      "</div>";
    if (me) {
      const mode = (
        act: string,
        mark: string,
        label: string,
        description: string,
        disabled = false,
      ) =>
        button(
          act,
          icon(mark) +
            "<span>" +
            label +
            "<small>" +
            description +
            "</small></span>",
          "battleChoice",
          "",
          disabled,
        );
      body +=
        hint(
          g.practice
            ? "Practice only. Wind, visibility and waters apply to manual battles."
            : "Manual and Fog Salvo victories earn 150 gold, 35 supplies and 40 XP before bonuses. Either captain can choose.",
        ) +
        mode(
          "manual",
          "sword",
          "Command in real time",
          "Take the flagship. Escorts guard you until ordered away. Keep the highest share of starting hull when time runs out.",
        ) +
        mode(
          "salvo",
          "target",
          "Fog Salvo · Hidden grid",
          "Smaller fleets fire first with an extra flare. Three ships afloat earn a third shot.",
        ) +
        mode(
          "fast",
          "next",
          d.fast.includes(i) ? "Waiting for opponent…" : "Fast resolve",
          "Estimated chance of victory · " + odds(me, enemy) + "%",
          d.fast.includes(i),
        );
      if (!g.practice) {
        body += hint(rescueNotice(g, me));
        if (ports(g, i).length)
          body +=
            button("retreat", "Withdraw · Concede victory", "wide") +
            hint(
              "Keep 80% of current hull and half your stores. " +
                returnNotice(g.turn),
            );
      }
    } else body += hint("Waiting for the captains to decide.");
    if (g.practice) body += button("mainMenu", "Exit practice", "wide");
    body += '<center id="deadline"></center>';
  } else
    switch (modal) {
      case "automation":
        if (s) {
          title = "Automation";
          body = automation(g, s);
        }
        break;
      case "manage": {
        const v = selected();
        if (v) {
          title = v.name;
          wide = true;
          if (!v.members[inspector.slot]) inspector.slot = 0;
          body = manage(g, i, v, inspector);
        }
        break;
      }
      case "navies":
        title = "Navy groups";
        wide = true;
        body = navyList(g, i);
        break;
      case "editNavy":
        title = "Navy group orders";
        wide = true;
        body = navyEditor(g, i, navyDraft);
        break;
      case "fleet":
        title = "Your fleets";
        body =
          fleet(g, i)
            .map((v) =>
              rowItem(
                v.name +
                  fleetBadge(v) +
                  "<small>" +
                  v.members.length +
                  " ship" +
                  (v.members.length > 1 ? "s" : "") +
                  " · " +
                  stats(v).hp +
                  " hull · " +
                  v.food +
                  " supplies" +
                  (v.training ? " · Training" : "") +
                  (v.navy ? " · " + navyOf(g, v)?.name : "") +
                  "</small>",
                button("find-" + v.id, v.mp + " moves " + icon("target")),
              ),
            )
            .join("") || hint("Build ships at a friendly port.");
        body =
          button("navies", "Navy groups & admirals", "wide") +
          body +
          recoveryList(g, i);
        break;
      case "research":
        wide = true;
        title = "Research";
        body = academy(g, i);
        break;
      case "admiralty":
        title = "The Admiralty";
        wide = true;
        body = admiralty(g, i);
        break;
      case "ports":
        title = "Your ports";
        body =
          button("admiralty", "The Admiralty · Production & supply", "wide") +
          (ports(g, i)
            .map((v) =>
              rowItem(
                v.name +
                  "<small>" +
                  (v.siege
                    ? "Under siege"
                    : v.level === 2
                      ? "Base"
                      : "Outpost") +
                  " · Level " +
                  rank(v) +
                  " · " +
                  amount("food", v.stock) +
                  "</small>",
                button("port-" + v.p, v.siege ? "Defend" : "Manage"),
              ),
            )
            .join("") || hint("Claim an island with a scout or warship."));
        break;
      case "routes":
        title = "Trade routes";
        body =
          hint(
            "Select a merchant alongside a port to start trading. A neighboring scout or warship can escort an active merchant.",
          ) +
          fleet(g, i)
            .filter((v) => has(v, "trade"))
            .map((v) => {
              const r = v.route;
              return rowItem(
                v.name +
                  "<small>" +
                  (r
                    ? land(g, r.from)!.name +
                      " → " +
                      land(g, r.to)!.name +
                      " · " +
                      r.cargo +
                      " cargo · " +
                      (blockaded(g, r) ? "Under siege · " : "") +
                      (guard(g, v) === v ? "Unguarded" : guard(g, v).name)
                    : "Idle") +
                  "</small>",
                button("find-" + v.id, "Select"),
              );
            })
            .join("");
        break;
      case "route": {
        title = "Assign trade route";
        const from = s && openPorts(g, i).find((v) => dist(v.p, s.p) === 1);
        body = !from
          ? hint("Sail next to a friendly port first.")
          : hint(
              "From " + from.name + " · Ships carry up to 25 supplies per leg.",
            ) +
            (openPorts(g, i)
              .filter((v) => v !== from)
              .map((v) =>
                rowItem(
                  v.name + " · " + dist(v.p, from.p) + " hexes",
                  button(
                    "assign-" + v.p,
                    "Trade",
                    "",
                    "",
                    dist(v.p, from.p) > 32,
                  ),
                ),
              )
              .join("") || hint("Establish a second port first."));
        break;
      }
      case "log":
        title = "Captain’s log";
        body =
          dispatchView(g, i) +
          (g.reports?.length
            ? "<h3>Battle reports</h3>" +
              g.reports.map((r) => reportLink(r, i)).join("") +
              "<h3>Journal</h3>"
            : "") +
          (g.log.map((line) => hint(line)).join("") ||
            hint(
              "Your first voyage begins. " +
                objective(g).label +
                " or eliminate all rivals.",
            ));
        break;
      case "island":
        if (o) {
          title = o.name;
          body = o.seen
            ? hint(
                "Last seen on turn " +
                  o.seen +
                  ". " +
                  (o.level
                    ? factions[o.owner].name +
                      " held this " +
                      (o.level === 2 ? "base." : "outpost.")
                    : "Unclaimed at last sighting.") +
                  " Return to these waters to update your chart.",
              )
            : islandPanel(g, i, o, s, portTab, draft);
          wide = !o.seen && !o.siege && o.owner === i;
        }
        break;
      case "attack": {
        const enemy = vessel(g, target);
        if (s && enemy) {
          const defender = guard(g, enemy);
          title = "Engage " + enemy.name + "?";
          body =
            hint(
              factions[enemy.owner].name +
                " · " +
                defender.members.length +
                " ships" +
                " · " +
                rating(defender) +
                " power · " +
                stats(defender).hp +
                " hull",
            ) +
            (enemy !== defender
              ? hint(
                  "Escorted by " + defender.name + ". Defeat the escort first.",
                )
              : "") +
            hint("Estimated fast victory chance · " + odds(s, defender) + "%") +
            hint(
              "Engaging spends all remaining movement. Nearby friendly fleets can tow disabled ships. A supply fleet provides two tows.",
            ) +
            button(
              "attackNow-" + enemy.id,
              "Engage" +
                (g.players[i].accounts ? " · " + powderFor(s) + " powder" : ""),
              "gold wide",
            );
        }
        break;
      }
      case "diplomacy":
        wide = true;
        title = "Diplomacy";
        body = diplomacy(g, i);
        break;
      case "factions":
        title = objective(g).label;
        body = ranking(g, i);
        break;
      case "win":
        if (g.practice) {
          title = g.winner === i ? "Exercise won" : "Exercise lost";
          locked = true;
          body =
            hint("Practice complete. Campaign saves are unchanged.") +
            button("repeatDrill", "Rematch", "gold wide") +
            button("mainMenu", "Main menu", "wide");
          break;
        }
        title = g.winner === i ? "Victory!" : "Campaign over";
        body =
          hint(
            factions[g.winner!].name +
              " won on turn " +
              g.turn +
              " · " +
              objective(g).label,
          ) +
          finalStats(result(g, i, "")!) +
          button("new", "New campaign", "gold wide") +
          button("multi", "Multiplayer", "wide") +
          button("mainMenu", "Main menu", "wide");
        break;
      case "help":
        title = "Captain’s handbook";
        body = help;
        break;
      case "sound":
        title = "Audio settings";
        body = soundSettings() + button("menu", "Back to game menu", "wide");
        break;
      case "menu": {
        title = "Blackwake";
        const rules = g.rules ?? defaults;
        const link = (key: string, label: string, mark: string) =>
          button(key, icon(mark) + "<span>" + label + "</span>", "menuLink");
        body =
          `<div class="briefing"><small>Turn ${g.turn} · ${esc(state.code)} · ${offline ? "Browser save" : "Host save"}</small>
           <strong>${objective(g).label}</strong>
           <div><span>Rivals ${campaignOptions.difficulty[rules.difficulty ?? "normal"]}</span>
           <span>Production ${campaignOptions.pace[rules.pace]}</span>
           <span>Storms ${campaignOptions.weather[rules.weather]}</span></div></div>` +
          '<div class="commandLinks">' +
          link("admiralty", "The Admiralty", "ports") +
          link("research", "Research", "compass") +
          link("factions", "Faction standings", "crown") +
          link("diplomacy", "Diplomacy", "routes") +
          link("log", "Captain’s log", "log") +
          link("fleet", "Fleet list", "fleet") +
          '</div><h3>Game options</h3><div class="commandLinks">' +
          link("load", "Resume saved game", "next") +
          link("new", "New solo campaign", "move") +
          link("multi", "Multiplayer", "multi") +
          link("sound", "Audio settings", "music") +
          link("help", "How to play", "help") +
          link("mainMenu", "Return to main menu", "menu") +
          "</div>";
        break;
      }
      case "load":
        title = "Resume saved game";
        body =
          hint(
            offline
              ? "Recent campaigns saved on this device."
              : "Recent seats in this browser. The original server must be running.",
          ) +
          saves()
            .map((save, j) =>
              rowItem(
                factions[save.seat].name +
                  " · " +
                  (save.turn ? "Turn " + save.turn : "Lobby") +
                  "<small>" +
                  esc(save.host) +
                  " · " +
                  esc(save.code) +
                  (save.private ? " · Private" : " · Solo") +
                  "</small>",
                button(
                  "loadSave-" + j,
                  save.code === state.code &&
                    save.host === host &&
                    save.key === state.key
                    ? "Current"
                    : "Resume",
                ),
              ),
            )
            .join("");
        break;
      case "new":
        title = "New solo campaign";
        body =
          hint(
            "Choose a faction for a quick start with standard rules, or customize your campaign.",
          ) +
          button(
            "configure",
            icon("settings") + "Campaign rules & map seed",
            "wide",
          ) +
          factions
            .map((f, j) =>
              rowItem(
                f.name + "<small>" + f.perk + "</small>",
                button("solo-" + j, "Sail"),
              ),
            )
            .join("");
        break;
      case "multi":
      case "lobby": {
        locked = !g;
        if (state.private) {
          title = "Private match";
          body =
            "<center>Match code <strong>" +
            state.code +
            "</strong></center>" +
            hint(
              g
                ? "Live match · " + esc(host)
                : "Share the server address, code and password with your friends. Choose an open faction. Empty seats become AI at launch.",
            ) +
            state.seats
              .map((v, j) =>
                rowItem(
                  factions[j].name +
                    "<small>" +
                    (v
                      ? esc(v.name) + (v.online ? " · online" : " · offline")
                      : g
                        ? "AI"
                        : "Available") +
                    "</small>",
                  v
                    ? i === j
                      ? "You"
                      : !v.online && hostPlayer
                        ? button("bot-" + j, "Replace with AI")
                        : ""
                    : !g
                      ? button("seat-" + j, "Choose")
                      : "",
                ),
              )
              .join("") +
            (!g
              ? hostPlayer
                ? button("start", "Start match", "gold wide")
                : hint("Waiting for the host to start.")
              : "") +
            button("leave", "Leave for solo game", "wide");
        } else if (offline) {
          title = "Multiplayer";
          body =
            hint(
              "This web version plays solo against computer captains and saves in your browser.",
            ) +
            hint(
              "For a private match with friends, download the source and run <b>npm run host</b>. The README explains how.",
            ) +
            button("new", "New solo campaign", "gold wide");
        } else {
          title = "Multiplayer";
          body =
            hint(
              "Host a private campaign or join a friend's server. Up to four captains.",
            ) +
            '<label>Captain name<input id="name" maxlength="20" value="' +
            esc(state.seats[i]!.name) +
            '"></label><label>Match password<input type="password" placeholder="At least 6 characters" maxlength="100" id="password"></label>' +
            button("host", "Create private match", "gold wide") +
            '<h3>Join a match</h3><label>Host address<input id="address" value="' +
            esc(host) +
            '"></label><label>Match code<input id="code" maxlength="6" placeholder="6 characters"></label>' +
            button("join", "Join match", "wide");
        }
        break;
      }
    }
  // Keep unsent names and caret position when a multiplayer snapshot arrives.
  const register = el("overlay").querySelector<HTMLElement>(".registry");
  const fields = register?.querySelectorAll("input");
  const editing = document.activeElement;
  // Keep the reader's place when replacing a panel.
  const scroll = el("overlay").querySelector("article")?.scrollTop ?? 0;
  const rosterScroll =
    el("overlay").querySelector(".manifest")?.scrollLeft ?? 0;
  const open = el("overlay").querySelector<HTMLDetailsElement>(
    "details:not([data-section])",
  )?.open;
  const restoreSections =
    modal === "admiralty" || modal === "island"
      ? rememberSections(el("overlay"))
      : undefined;
  const active =
    wide &&
    document.activeElement instanceof HTMLButtonElement &&
    el("overlay").contains(document.activeElement)
      ? document.activeElement.dataset.act
      : null;
  el("overlay").innerHTML = title
    ? '<div class="veil"><article role="dialog" aria-modal="true" aria-label="' +
      esc(title) +
      '" data-panel="' +
      (g?.duel ? "battle" : esc(modal)) +
      '"' +
      (wide
        ? modal === "manage"
          ? ' class="port navy"'
          : ' class="port"'
        : "") +
      ">" +
      (locked ? "" : button("close", icon("close"), "dismiss", "Close")) +
      (wide ? "" : "<h1>" + title + "</h1>") +
      body +
      "</article></div>"
    : "";
  const view = [
    modal,
    target,
    portTab,
    modal === "manage" ? inspector.page : "",
  ].join();
  el("hud").inert = !!title;
  if (view === lastView) {
    const article = el("overlay").querySelector("article");
    restoreSections?.();
    const details = el("overlay").querySelector<HTMLDetailsElement>(
      "details:not([data-section])",
    );
    if (details && open) details.open = true;
    if (article) article.scrollTop = scroll;
  }
  if (
    fields &&
    register?.dataset.ship ===
      el("overlay").querySelector<HTMLElement>(".registry")?.dataset.ship
  ) {
    for (const field of fields) {
      const next = el(field.id) as HTMLInputElement;
      if (next.defaultValue !== field.defaultValue || next.disabled) continue;
      next.value = field.value;
      if (field === editing) {
        next.focus({ preventScroll: true });
        next.setSelectionRange(field.selectionStart, field.selectionEnd);
      }
    }
  }
  const roster = el("overlay").querySelector(".manifest");
  if (roster && modal === "manage") {
    roster.scrollLeft = rosterScroll;
    const ship = roster.querySelector('[aria-pressed="true"]');
    if (ship) {
      const box = ship.getBoundingClientRect(),
        area = roster.getBoundingClientRect();
      if (box.left < area.left) roster.scrollLeft -= area.left - box.left;
      if (box.right > area.right) roster.scrollLeft += box.right - area.right;
    }
  }
  if (active)
    el("overlay")
      .querySelector<HTMLButtonElement>(
        `button[data-act="${CSS.escape(active)}"]`,
      )
      ?.focus({ preventScroll: true });
  lastView = view;
}
let lastView = "";
// Chart hover: move the crosshair and fill the tooltip from the hit column.
document.addEventListener("pointermove", (e) => {
  const hit = (e.target as Element).closest?.(
    ".chart .hit",
  ) as SVGRectElement | null;
  for (const fig of document.querySelectorAll<HTMLElement>(".chart.hover"))
    if (!hit || !fig.contains(hit)) fig.classList.remove("hover");
  if (!hit) return;
  const fig = hit.closest(".chart") as HTMLElement,
    svg = fig.querySelector("svg")!,
    tip = fig.querySelector(".tip") as HTMLElement,
    cross = fig.querySelector(".cross")!,
    x = hit.dataset.x!;
  fig.classList.add("hover");
  cross.setAttribute("x1", x);
  cross.setAttribute("x2", x);
  tip.innerHTML = hit.dataset.tip!;
  const box = svg.getBoundingClientRect(),
    frame = fig.getBoundingClientRect(),
    px =
      box.left -
      frame.left +
      (Number(x) / svg.viewBox.baseVal.width) * box.width;
  const flip = px > frame.width * 0.6;
  tip.style.left = (flip ? px - tip.offsetWidth - 12 : px + 12) + "px";
  tip.style.top = box.top - frame.top + 8 + "px";
});
function clickMap(p: number) {
  if (!g || g.duel || g.winner !== undefined) return;
  if (p < 0) return;
  const v = at(g, p),
    o = land(g, p),
    s = mine();
  if (table.active && camera.zoom < 0.41) {
    if (v) choose(v, true);
    else {
      focus(p);
      if (o) show("island", p);
    }
    return;
  }
  if (o) {
    show("island", p);
    return;
  }
  if (v) {
    const course =
      s && v.owner !== i && !peaceful(g, i, v.owner) && approach(g, s, p);
    if (
      !g.paused &&
      v.owner !== i &&
      s &&
      !g.players[i].done &&
      canMove(s) &&
      course &&
      sailingCost(g, s.p, course) < s.mp
    ) {
      show("attack", v.id);
      return;
    }
    choose(v);
    return;
  }
  if (g.paused) return;
  if (s && !g.players[i].done && p >= 0) {
    if (paths(g, s).has(p)) {
      hover = -1;
      send("sail", { id: s.id, target: p });
    } else
      toast(
        status(g, p) !== 2
          ? "Outside sight. Sail to a nearer dotted hex first."
          : "Outside sailing range. Select a dotted hex.",
      );
  } else choose();
}
const input = (id: string) => (el(id) as HTMLInputElement).value;
document.addEventListener("click", (e) => {
  const node = e.target as HTMLElement;
  if (node.id === "mini") {
    miniPan(node as HTMLCanvasElement, e.clientX, e.clientY);
    return;
  }
  if (review) {
    if (node.closest("button")?.dataset.act === "dismissReport") closeReport();
    return;
  }
  if (node.classList.contains("veil") && g && !g.duel) {
    show("");
    return;
  }
  const raw = node.closest("button")?.dataset.act;
  if (!raw) return;
  const [act, n, k] = raw.split("-"),
    num = Number(n),
    s = selected();
  switch (act) {
    case "exercise":
      send(act, { id: s?.id, enabled: !s?.training });
      break;
    case "explore":
      send("explore", { id: s?.id, enabled: !s?.explore });
      break;
    case "resupply": {
      const recipient = el("recipient") as HTMLSelectElement | null;
      send("restock", {
        id: s?.id,
        threshold: Number((el("threshold") as HTMLInputElement).value),
        target: recipient ? Number(recipient.value) : undefined,
      });
      break;
    }
    case "recall":
      send("restock", { id: s?.id, threshold: 0 });
      break;
    case "plot":
      plot.slot = num;
      panel();
      break;
    case "rotate":
      plot.vertical = !plot.vertical;
      panel();
      break;
    case "homeGrid":
      plot.home = !plot.home;
      panel();
      break;
    case "light":
    case "shell":
      plot.flare = act === "light";
      plot.home = false;
      panel();
      break;
    case "place":
      send(act, { id: plot.slot, target: num, enabled: plot.vertical });
      break;
    case "fire":
    case "flare":
      plot.flare = false;
      send(act, { target: num });
      break;
    case "chart":
    case "sea":
      mapMode(act === "chart");
      break;
    case "ledger":
      table.ledger = !table.ledger;
      render();
      break;
    case "foldMap":
      table.folded = !table.folded;
      if (!compactMap.matches)
        localStorage.setItem(
          "blackwake-mini",
          table.folded ? "folded" : "open",
        );
      render();
      break;
    case "nextStorm": {
      const storms = g.storms ?? [];
      if (!storms.length) break;
      const current = storms.findIndex((b) => b.p === table.lastStorm);
      const storm = storms[(current + 1) % storms.length];
      table.lastStorm = storm.p;
      foldedSurvey = g.discovery?.announced;
      table.ledger = false;
      if (compactMap.matches) table.folded = true;
      focusStorm(g, storm.p);
      render();
      break;
    }
    case "clearLayer":
    case "supplyLayer":
    case "pactLayer":
    case "outputLayer":
    case "powerLayer":
    case "weatherLayer":
      table.layer = act === "clearLayer" || table.layer === act ? "" : act;
      render();
      break;
    case "lanes":
      table.showLanes = !table.showLanes;
      render();
      break;
    case "overview":
      overview(g, i);
      break;
    case "close":
      show("");
      break;
    case "in":
      zoom(1.2);
      break;
    case "out":
      zoom(1 / 1.2);
      break;
    case "home":
      focus(s?.p ?? fleet(g, i)[0]?.p ?? ports(g, i)[0]?.p ?? 0);
      break;
    case "clear":
      choose();
      break;
    case "find":
      if (innerWidth < 830) table.ledger = false;
      choose(vessel(g, num), true);
      break;
    case "truce":
    case "commercial":
      send("treaty", { target: num, enabled: act === "commercial" });
      break;
    case "refuse":
    case "ratify":
      send(act, { target: num });
      break;
    case "iron":
    case "powder":
      send(act);
      break;
    case "fund":
    case "decline":
      send("respond", { id: num, enabled: act === "fund" });
      break;
    case "study":
    case "doctrine":
      send(act, { [act]: n });
      break;
    case "specialize":
      send(act, { id: num, specialty: k });
      break;
    case "appoint": {
      const value = (key: string) =>
        (el("auto-" + key) as HTMLInputElement).value;
      send("governor", {
        id: num,
        reserve: Number(value("reserve")),
        kind: value("kind"),
        quota: Number(value("quota")),
        floor: Number(value("floor")),
      });
      break;
    }
    case "dismissGov":
      send("governor", { id: num, enabled: false });
      break;
    case "sortYards":
      commandView.descending =
        commandView.sort === n && !commandView.descending;
      commandView.sort = n;
      panel();
      break;
    case "inspectYard":
      commandView.port = num;
      panel();
      if (innerWidth <= 740)
        document
          .querySelector(".commandQueues")
          ?.previousElementSibling?.scrollIntoView({ block: "start" });
      break;
    case "supplyMap":
      table.layer =
        modal === "admiralty" || table.layer !== "supplyLayer"
          ? "supplyLayer"
          : "";
      table.ledger = false;
      modal = "";
      if (table.layer) overview(g, i);
      render();
      break;
    case "openYard":
      show("island", num);
      portTab = "shipyard";
      panel();
      break;
    case "port":
      focus(num);
      show("island", num);
      break;
    case "island":
      show(act, num);
      break;
    case "foldReport":
      foldedSurvey = g.discovery?.announced;
      render();
      break;
    case "locate":
      if (num === g.discovery?.p) foldedSurvey = g.discovery.announced;
      camera.zoom = Math.max(1, camera.zoom);
      table.ledger = false;
      focus(num);
      render();
      break;
    case "weather":
      foldedSurvey = g.discovery?.announced;
      table.ledger = false;
      focusStorm(g, num);
      render();
      break;
    case "postCaptain":
      shipId = num;
      inspector = inspect("command");
      show("manage");
      break;
    case "editNavy":
      navyDraft = editNavy(g, i, num);
      show(act, num);
      break;
    case "navyMember":
      if (navyDraft.units.includes(num))
        navyDraft.units = navyDraft.units.filter((id) => id !== num);
      else navyDraft.units.push(num);
      panel();
      break;
    case "navyFlag":
      navyDraft.admiral = n === "none" ? undefined : (n as Admiral);
      panel();
      break;
    case "saveNavy":
      try {
        const name = groupName(g, i, input("navyName"), navyDraft.id);
        send("navy", { ...navyDraft, name });
        show("navies");
      } catch (error) {
        toast((error as Error).message);
      }
      break;
    case "disbandNavy":
      send(act, { id: num });
      show("navies");
      break;
    case "renameFleet":
    case "renameShip":
    case "captain": {
      if (!s || s.owner !== i || modal !== "manage") break;
      const serial = s.members[inspector.slot]?.serial;
      if (act === "captain")
        send(act, { id: s.id, serial, captain: n === "none" ? null : n });
      else send(act, { id: s.id, serial, name: input(act).trim() });
      break;
    }
    case "manage":
      inspector = inspect();
      show("manage");
      break;
    case "member":
      if (!s?.members[num]) break;
      if (modal !== "manage") inspector = inspect();
      inspector.slot = num;
      show("manage");
      break;
    case "page":
      if (modal !== "manage") inspector = inspect();
      inspector.page = n as FleetPage;
      show("manage");
      break;
    case "branch":
    case "tech":
      if (!isTech(n) || !s || s.owner !== i) break;
      inspector.page = "tech";
      inspector.tech = n;
      panel();
      break;
    case "refit":
      if (!s || !isTech(n)) break;
      send("refit", {
        id: s.id,
        target: inspector.slot,
        serial: s.members[inspector.slot].serial,
        tech: n,
      });
      break;
    case "edit":
      inspector = inspect("organize");
      shipId = num;
      modal = "manage";
      render();
      break;
    case "commission":
      send(act, { id: s?.id, kind: n });
      break;
    case "detach":
    case "merge":
      send(act, { id: s?.id, target: num });
      break;
    case "battleFit":
      frameBattle();
      break;
    case "battleZoom":
      magnify(num === 1 ? 1.28 : 1 / 1.28, innerWidth / 2, view.frameY);
      break;
    case "findFlag":
      findFlag(g.duel!.live!);
      break;
    case "unit":
      {
        const u = g.duel!.live!.units[num];
        select(num, e.shiftKey);
        if (
          !e.shiftKey &&
          (e.detail === 2 ||
            Math.abs(u.x - view.x) * view.scale > innerWidth / 2 - 48 ||
            Math.abs(u.y - view.y) * view.scale > view.frameY - 106)
        ) {
          view.x = u.x;
          view.y = u.y;
        }
      }
      break;
    case "line":
    case "column":
    case "wedge":
    case "preserve":
      helm.formation = act;
      break;
    case "guard":
    case "engage":
    case "flagship":
    case "chain":
    case "hold":
    case "boost":
    case "heal":
    case "stop":
      send(act, { units: helm.selected });
      break;
    case "start":
    case "end":
    case "retreat":
    case "fast":
    case "manual":
    case "scatter":
    case "ready":
    case "salvo":
      send(act);
      break;
    case "seat":
    case "bot":
      send(act, { seat: num });
      break;
    case "loadSave": {
      const save = saves()[num];
      const msg = { type: "resume", key: save.key, code: save.code };
      if (host !== save.host) {
        host = save.host;
        connect(msg);
      } else send("resume", msg);
      show("");
      break;
    }
    case "repeatDrill":
      if (drill) launch(drill, location.host);
      break;
    case "configure":
      toMainMenu();
      openSetup();
      break;
    case "mainMenu":
      toMainMenu();
      break;
    case "solo":
      send("solo", { seat: num, name: state.seats[i]?.name });
      break;
    case "leave":
      if (confirm("Leave this seat? The host can replace you with AI.")) {
        host = location.host;
        connect({ type: "solo", name: state.seats[i]?.name });
      }
      break;
    case "host":
    case "join": {
      const msg = {
        type: act,
        password: input("password"),
        name: input("name"),
        code: input("code").trim().toUpperCase(),
      };
      const address = input("address")
        .trim()
        .replace(/^https?:\/\//, "")
        .replace(/\/$/, "");
      if (act === "join" && address !== host) {
        if (!/^[\w.-]+(:\d{1,5})?$/.test(address)) {
          toast("Enter a hostname or IP with optional port.");
          return;
        }
        host = address;
        connect(msg);
      } else send(act, msg);
      break;
    }
    case "design":
      if (designs.includes(n as Kind)) draft.kind = n as Kind;
      panel();
      break;
    case "plan":
      if (modal === "manage") inspector.deck = n === "deck";
      else draft.deck = n === "deck";
      panel();
      break;
    case "stage": {
      const port = land(g, target);
      if (port && canBuild(port, draft.kind) && draft.ships.length < LIMIT)
        draft.ships.push(draft.kind);
      panel();
      break;
    }
    case "unstage":
      draft.ships.splice(num, 1);
      panel();
      break;
    case "build":
      if (draft.launching) break;
      draft.launching = connected;
      send(act, { id: num, kind: k, escorts: draft.ships.slice(1) });
      panel();
      break;
    case "withdraw":
    case "assault":
    case "rally":
      send(act, { id: num });
      break;
    case "priority":
    case "rush":
    case "cancelJob":
      send(act, { id: num, target: Number(k) });
      break;
    case "enlist":
      send("recruit", { id: num, course: k });
      break;
    case "recruit":
    case "upgrade":
      send(act, { id: num, kind: k });
      break;
    case "report": {
      const r = g.reports?.find((v) => v.id === num);
      if (r) {
        openReport(r);
        panel();
      }
      break;
    }
    case "charter":
      send(act, { id: s?.id, charter: n });
      break;
    case "abandon":
      send(act, { id: s?.id });
      break;
    case "commend":
      send(act, { id: s?.id, target: num });
      break;
    case "defense":
      send(act, { id: num, coast: k });
      break;
    case "improve":
      send(act, { id: num, work: k });
      break;
    case "tab":
      portTab = n as PortTab;
      panel();
      break;
    case "claim":
      if (land(g, num)?.owner === -1) show("");
      send(act, { id: s?.id, target: num });
      break;
    case "cancel":
    case "transfer":
    case "repair":
    case "refuel":
    case "bombard":
    case "attackNow":
    case "assign":
    case "escort":
      show("");
      send(act === "attackNow" ? "attack" : act === "assign" ? "route" : act, {
        id: s?.id,
        target: num,
      });
      break;
    default:
      show(act);
  }
});
function mapMode(active: boolean) {
  table.active = active;
  localStorage.setItem("blackwake-map", active ? "chart" : "sea");
  hover = -1;
  if (!active) zoom(1);
  render();
}
function tooltip() {
  const node = el("tooltip");
  node.style.display = "none";
  if (!g || hover < 0 || review || g.duel || modal || drag) return;
  const s = mine(),
    v = at(g, hover),
    o = land(g, hover);
  const range = s && paths(g, s).get(hover);
  let label = "";
  if (v)
    label =
      v.name +
      " · " +
      v.members.length +
      " ship" +
      (v.members.length > 1 ? "s" : "") +
      (v.owner !== i ? " · " + factions[v.owner].name : "");
  else if (o?.seen) label = o.name + " · Last seen on turn " + o.seen;
  else if (o)
    label =
      o.name +
      " · " +
      (o.level
        ? factions[o.owner].name +
          " · Level " +
          rank(o) +
          " · Battery " +
          battery(o, g.turn).strength
        : "Unclaimed") +
      " · " +
      site(o).name;
  else if (range?.length && s)
    label =
      "Sail " +
      range.length +
      " · " +
      range.length * stats(s).burn +
      " supplies";
  const unit = v ?? o;
  const mark = unit && layerMark(table.layer, g, i, unit);
  if (mark?.detail) label += " · " + mark.detail;
  const note = whaleNote(g, hover);
  if (note) label += (label ? " · " : "") + note;
  const approaching = incoming(g, hover);
  const weather = weatherAt(g, hover) ?? approaching;
  if (weather && !(mark && table.layer === "weatherLayer"))
    label +=
      (label ? " · " : "") +
      (approaching ? "Storm next turn" : phase(g, weather)) +
      " · " +
      course(g, weather) +
      " · turns " +
      weather.starts +
      "–" +
      weather.ends +
      (range?.length && s
        ? " · " + Math.min(s.mp, sailingCost(g, s.p, range)) + " moves"
        : "");
  if (!label && status(g, hover) < 2)
    label = status(g, hover) ? "Charted · Out of sight" : "Uncharted waters";
  if (!label) return;
  node.textContent = label;
  node.style.display = "block";
  node.style.left =
    Math.min(innerWidth - node.offsetWidth - 4, pointer.x + 15) + "px";
  node.style.top =
    (pointer.y > innerHeight - 50 ? pointer.y - 42 : pointer.y + 18) + "px";
}
let pointer = { x: 0, y: 0 };
let drag: PosDrag | undefined;
type PosDrag = {
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
};
// Touch pinch: two fingers zoom by their change in spread and pan with their
// midpoint. Once a pinch starts, touches do nothing until every finger lifts,
// so the last finger off the glass cannot fire a tap or jerk the camera.
const touches = new Map<number, { x: number; y: number }>();
let pinch: { spread: number; x: number; y: number } | undefined;
let pinched = false;
function fingers() {
  const [a, b] = touches.values();
  return {
    spread: Math.hypot(a.x - b.x, a.y - b.y),
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}
function track(e: PointerEvent) {
  if (e.pointerType !== "touch") return false;
  if (e.type === "pointerdown") touches.set(e.pointerId, pointAt(e));
  else if (touches.has(e.pointerId)) {
    if (e.type === "pointermove") touches.set(e.pointerId, pointAt(e));
    else touches.delete(e.pointerId);
  }
  if (e.type === "pointerdown" && touches.size === 2 && !pinched) {
    drag = undefined;
    helm.start = undefined;
    helm.panning = helm.directing = false;
    hover = -1;
    pinched = true;
  }
  if (!pinched) return false;
  if (e.type === "pointermove" && pinch && touches.size >= 2) {
    const next = fingers();
    const f =
      pinch.spread > 0 && next.spread > 0 ? next.spread / pinch.spread : 1;
    // Pan first, then zoom about the new midpoint, so the spot under the
    // fingers stays under them.
    if (g?.duel?.live) {
      navigate(next.x - pinch.x, next.y - pinch.y);
      magnify(f, next.x, next.y);
    } else if (g && !g.duel) {
      pan(next.x - pinch.x, next.y - pinch.y);
      zoom(f, next.x, next.y);
    }
    pinch = next;
  } else if (e.type !== "pointermove") {
    pinch = touches.size >= 2 ? fingers() : undefined;
    if (!touches.size) pinched = false;
  }
  return true;
}
const pointAt = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
canvas.onpointerdown = (e) => {
  if (track(e)) {
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  if (g?.duel?.live) {
    const p = aim(e.clientX, e.clientY);
    helm.directing = e.button === 2;
    helm.panning = e.button === 1;
    helm.start = helm.mouse = p;
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  drag = {
    x: e.clientX,
    y: e.clientY,
    startX: e.clientX,
    startY: e.clientY,
    moved: false,
  };
  canvas.setPointerCapture(e.pointerId);
};
function tacticalOrder(p: { x: number; y: number }, append: boolean) {
  const b = g.duel!.live!,
    n = pick(b, p);
  if (!helm.selected.length) return;
  const units = helm.selected.slice();
  if (n >= 0 && b.units[n].side !== helm.side)
    send("focus", { target: n, units });
  else send("steer", { ...p, append, formation: helm.formation, units });
}
canvas.onpointermove = (e) => {
  if (track(e)) return;
  if (g?.duel?.live) {
    helm.mouse = aim(e.clientX, e.clientY);
    if (helm.panning) navigate(e.movementX, e.movementY);
    canvas.style.cursor = helm.panning
      ? "grabbing"
      : pick(g.duel.live, helm.mouse) >= 0
        ? "pointer"
        : "crosshair";
    return;
  }
  if (!g || g.duel) return;
  pointer = { x: e.clientX, y: e.clientY };
  if (drag) {
    if (Math.hypot(drag.startX - e.clientX, drag.startY - e.clientY) > 4)
      drag.moved = true;
    if (drag.moved) pan(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX;
    drag.y = e.clientY;
    hover = -1;
  } else hover = locate(e.clientX, e.clientY, g);
  canvas.style.cursor = drag
    ? "grabbing"
    : hover >= 0 &&
        (at(g, hover) ||
          land(g, hover) ||
          (mine() && paths(g, mine()!).has(hover)))
      ? "pointer"
      : "grab";
};
canvas.onpointerup = (e) => {
  if (track(e)) return;
  if (g?.duel?.live) {
    const b = g.duel.live,
      p = aim(e.clientX, e.clientY),
      n = pick(b, p);
    if (helm.start && !helm.panning) {
      const dragging =
        Math.hypot(helm.start.x - p.x, helm.start.y - p.y) * view.scale >
        (e.pointerType === "touch" ? 12 : 6);
      if (helm.directing) {
        if (dragging && helm.selected.length)
          send("steer", {
            ...helm.start,
            units: helm.selected,
            append: e.shiftKey,
            formation: helm.formation,
            heading: Math.atan2(p.y - helm.start.y, p.x - helm.start.x),
          });
        else tacticalOrder(p, e.shiftKey);
      } else if (dragging) dragSelect(b, p, e.shiftKey);
      else if (n >= 0 && b.units[n].side === helm.side) select(n, e.shiftKey);
      else tacticalOrder(p, e.shiftKey);
    }
    helm.start = undefined;
    helm.panning = helm.directing = false;
    return;
  }
  if (drag && !drag.moved && g && !g.duel) {
    clickMap(locate(e.clientX, e.clientY, g));
    hover = -1;
  }
  drag = undefined;
};
canvas.onpointerleave = () => {
  hover = -1;
  if (!helm.start) helm.mouse = undefined;
};
canvas.onpointercancel = (e) => {
  track(e);
  drag = undefined;
  helm.start = undefined;
  helm.panning = helm.directing = false;
};
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onwheel = (e) => {
  hover = -1;
  e.preventDefault();
  if (g?.duel?.live)
    magnify(e.deltaY < 0 ? 1.16 : 1 / 1.16, e.clientX, e.clientY);
  if (!g?.duel) zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);
};
window.onkeydown = (e) => {
  if (e.target instanceof HTMLInputElement && e.target.closest(".registry")) {
    if (e.key === "Enter" && !e.isComposing) {
      if (e.target.id === "navyName")
        document
          .querySelector<HTMLButtonElement>('[data-act="saveNavy"]')
          ?.click();
      else (e.target.nextElementSibling as HTMLButtonElement)?.click();
    }
    if (e.key === "Escape") e.target.blur();
    return;
  }
  if (isMenuOpen()) return;
  if (review) {
    if (e.key === "Escape") closeReport();
    return;
  }
  if (!g) return;
  if (g.practice && e.key === "Escape" && !g.duel?.live) {
    toMainMenu();
    return;
  }
  if (g.duel?.live) {
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.altKey || e.metaKey) {
      if (!e.ctrlKey || !/^[1-9]$/.test(key)) return;
    }
    if (key === "a") selectAll(g.duel.live);
    if (key === "f") findFlag(g.duel.live);
    if (key === "o") frameBattle();
    if (!e.repeat && (key === "e" || key === "g"))
      (el(key === "e" ? "engage" : "guard") as HTMLButtonElement).click();
    if (key === "s" && helm.selected.length)
      send("stop", { units: helm.selected });
    if (key === "escape") helm.selected = [];
    if (/^[1-9]$/.test(key)) {
      e.preventDefault();
      if (e.ctrlKey) helm.groups.set(key, [...helm.selected]);
      else if (helm.groups.has(key)) helm.selected = helm.groups.get(key)!;
    }
    return;
  }
  if (e.key === "Escape") {
    if (modal) show("");
    else choose();
    return;
  }
  if (
    (modal === "island" || modal === "manage") &&
    e.target instanceof HTMLButtonElement &&
    e.target.matches(".tabs button") &&
    ["ArrowRight", "ArrowLeft"].includes(e.key)
  ) {
    const tabs = [
      ...document.querySelectorAll<HTMLButtonElement>(".tabs button"),
    ];
    const next =
      tabs[
        (tabs.indexOf(e.target) +
          (e.key === "ArrowLeft" ? -1 : 1) +
          tabs.length) %
          tabs.length
      ];
    e.preventDefault();
    next.focus();
    next.click();
    return;
  }
  if (
    modal ||
    (e.target instanceof HTMLElement &&
      (e.target.isContentEditable ||
        e.target.matches("input, textarea, select")))
  )
    return;
  if (!g.duel) {
    if (
      /^F[1-8]$/.test(e.key) &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.shiftKey &&
      !e.isComposing
    ) {
      const control = document.querySelector<HTMLButtonElement>(
        `#controls [aria-keyshortcuts="${e.key}"]`,
      );
      if (control) {
        e.preventDefault();
        if (!e.repeat) control.click();
      }
      return;
    }
    switch (e.key.toLowerCase()) {
      case "p":
        show("admiralty");
        break;
      case "f":
        show("fleet");
        break;
      case "m":
        mapMode(!table.active);
        break;
      case "l":
        table.ledger = !table.ledger;
        render();
        break;
      case "o":
        overview(g, i);
        break;
      case "n": {
        const ready = fleet(g, i).filter((v) => canMove(v));
        if (ready.length)
          choose(
            ready[(ready.findIndex((v) => v.id === shipId) + 1) % ready.length],
            true,
          );
        break;
      }
    }
  }
};
let wideView = false,
  lastTooltip = 0,
  tipKey = "",
  tipGame: Game | undefined,
  lastPanel = 0;
function frame(time: number) {
  // The title screen covers everything; skip drawing the campaign behind it.
  if (isMenuOpen()) {
    requestAnimationFrame(frame);
    return;
  }
  const wide = table.active && camera.zoom < 0.41;
  if (wide !== wideView) {
    document.body.classList.toggle("overview", wide);
    wideView = wide;
  }

  if (time - lastTooltip > 90) {
    const next = [
      hover,
      pointer.x,
      pointer.y,
      modal,
      !!drag,
      shipId,
      table.layer,
    ].join();
    if (next !== tipKey || tipGame !== g) {
      tooltip();
      tipKey = next;
      tipGame = g;
    }
    lastTooltip = time;
  }
  if (review && g.duel) reportButton();
  if (aftermath) {
    const t = (time - aftermath.started) / 1000;
    if (t < 3.25) {
      aftermath.arena.time = aftermath.remaining - t;
      if (t > 0.85) aftermath.arena.fx = [];
      else for (const f of aftermath.arena.fx) f.t = 0.85 - t;
      battle(aftermath.arena, time / 1000);
    }
  } else if (g) {
    draw(g, i, selected()?.p ?? -1, hover, time / 1000);
    const chart = el("mini") as HTMLCanvasElement;
    if (chart) mini(chart, g, i);
    if (g.duel && !review) {
      const b = g.duel.live;
      if (b) {
        if (time - lastPanel > 75 || !el("timer").textContent) {
          refresh(b);
          lastPanel = time;
        }
      } else if (!el("deadline")) {
        if (!g.duel.ids.some(underway)) panel();
      } else if (el("deadline"))
        el("deadline").textContent = !g.duel.deadline
          ? ""
          : (g.duel.salvo ? "Auto in " : "Fast resolution in ") +
            Math.max(0, Math.ceil((g.duel.deadline - Date.now()) / 1000)) +
            "s";
    }
  }
  requestAnimationFrame(frame);
}
function launch(msg: Record<string, unknown>, address: string) {
  drill = msg.type === "exercise" ? msg : undefined;
  closeMenu();
  const loading = el("loading");
  loading.textContent = "Charting waters…";
  loading.style.display = "grid";
  host = address;
  auto = true;
  pending = true;
  void assets.then(() => connect(msg));
}
function toMainMenu() {
  drill = undefined;
  shoreSound(0);
  battleMusic(false);
  if (socket) {
    socket.onclose = null;
    socket.close();
  }
  connected = false;
  sessionStorage.removeItem("seat");
  modal = "";
  openMenu();
}
// A tab's first visit opens the title screen. Reloading the tab resumes its seat.
initLogbook();
initSound();
document.addEventListener("change", (event) => {
  if (
    event.target instanceof HTMLInputElement &&
    event.target.dataset.volume === "effects"
  )
    sound("bell");
});
initMenu({ offline, saves, launch });
const resuming = !!sessionStorage.getItem("seat");
if (!resuming) openMenu();
pending = resuming;
assets
  .then(() => {
    if (resuming) connect();
    requestAnimationFrame(frame);
  })
  .catch(
    () =>
      (el("loading").textContent =
        "Game artwork failed to load. Reload to try again."),
  );
