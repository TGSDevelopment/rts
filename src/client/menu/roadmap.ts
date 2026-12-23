// Retain the original status codes so existing visitors keep their read history.
import { esc, icon, rose } from "../ui/ui.js";

type Dig = "unearthed" | "digging" | "buried";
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
      "Every ship design has its own tree, from 10 scout fittings to 40 for a ship of the line.",
    notes: [
      "Picking a fitting at a fork closes the other path. On warships, whole branches depend on earlier choices.",
      "Train idle fleets for up to 40 XP. Veteran crews can qualify for six tiers of fittings.",
      "A navy can commission one ship of the line, including ships in recovery.",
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
      "See who survived, who withdrew and which disabled ships are coming home.",
    notes: [
      "Withdraw before combat to concede the battle and preserve your ships.",
      "Adjacent fleets help tow disabled ships. Check Your fleets for their return turns.",
      "The log keeps five recent reports. Each crew remembers its first battle and recent actions.",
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
      "The first captain’s roadmap brought release notes and plans together on the title screen.",
    notes: [
      "Open it from Roadmap & news on the title screen.",
      "New entries and changes in status are marked New until your next visit.",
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
    id: "news-archive",
    title: "The update archive",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Find a rule change, catch up on releases or look ahead to planned features.",
    notes: [
      "Search titles and the full text of each update.",
      "Use the filters to separate released features from plans.",
      "On a phone, tap Browse updates to open the list. Previous and Next follow your filtered results.",
    ],
  },
  {
    id: "soundtrack",
    title: "Songs of the sea",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "The original soundtrack paired The Black Nag and Greensleeves with instrumental arrangements of Drunken Sailor and Blow the Man Down.",
    notes: [
      "Guns off the Narrows was the first original combat score.",
      "Listen for the rush of water under the bow, hammers at the shipyard and a chime when a refit is complete.",
      "Adjust music and effects separately in Settings or open Audio settings during a campaign. Set either slider to zero to mute it.",
    ],
  },
  {
    id: "production",
    title: "The working harbor",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Build ships and train crews over several turns, with separate queues at every port.",
    notes: [
      "Queue a ship or staged fleet in Harbor. Crew are drawn at launch, so you can train them in Overview while the hulls take shape.",
      "Improve drydocks and barracks, keep settlers happy and bring in cargo to speed up both queues.",
      "Use overtime, reprioritize orders or cancel to recover unused materials. A siege freezes work and the victor takes over damaged projects.",
    ],
  },
  {
    id: "admiralty",
    title: "The Admiralty",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Review every shipyard, training class and supply rating in one sortable register.",
    notes: [
      "Open the Admiralty through Ports or the ledger, or press P.",
      "Select an island to manage both queues. Sort by stores, hulls, trainees or income to compare your holdings.",
      "The supply map displays each friendly port’s network score on both the chart and sea.",
    ],
  },
  {
    id: "campaign-rules",
    title: "Choose your campaign",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Set a course for a trading empire, naval dominance, territorial conquest or a sixty-turn score race.",
    notes: [
      "Expand Campaign rules & map seed before choosing a solo faction.",
      "Choose production speed, starting reserves, storm frequency and island density. Replay a map by entering the same seed and density.",
      "Track the current objective in Faction standings.",
    ],
  },
  {
    id: "governors",
    title: "Port governors",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Give a port standing orders to replace lost ships or train reserve crews.",
    notes: [
      "Select a port in the Admiralty and open Governor. Set a target for one design, a spare crew level and a gold reserve.",
      "Governors account for orders throughout the empire and leave at least 20 settlers after recruiting. Stop new orders to take over manually.",
    ],
  },
  {
    id: "specialization",
    title: "Island specialization",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Give each island a distinct role, from a naval arsenal to a pirate haven.",
    notes: [
      "Choose one of eight roles under Improvements. Review the benefits and tradeoffs before spending 120 gold and 35 timber.",
      "Roles survive capture. You can change a role after eight turns.",
    ],
  },
  {
    id: "doctrines",
    title: "Research and naval doctrine",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Set your faction’s priorities at the Admiralty and choose one permanent naval doctrine.",
    notes: [
      "Study two levels each in engineering, gunnery, logistics, administration, military drill and navigation.",
      "A first completed study unlocks doctrine selection. Naval bases speed research, and losing access to every port pauses it.",
    ],
  },
  {
    id: "dispatches",
    title: "Dispatches from the islands",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "A signal on the captain’s log means someone ashore needs your decision.",
    notes: [
      "Weather, food shortages, trade and shipbuilding influence which dispatch arrives.",
      "Choose an immediate payment or fund a project and meet its conditions three turns later. Campaign history records what happened.",
    ],
  },
  {
    id: "battle-simulator",
    title: "Battle simulator",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Practice against a custom enemy without risking a campaign fleet.",
    notes: [
      "Choose ships, captains and crew experience for both sides. Try wind from different directions or reduced range in fog.",
      "Practice supports all three resolution modes. Rematches keep your setup and never write a campaign save.",
    ],
  },
  {
    id: "advanced-economy",
    title: "Iron, powder and wages",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Turn on the advanced economy when starting a solo campaign to manage a naval budget.",
    notes: [
      "Budget iron for new hulls and powder for attacks. Improve drydocks and barracks for steady production.",
      "Track wages, maintenance and arrears in the Admiralty’s Treasury. Buy emergency supplies from an open port.",
    ],
  },
  {
    id: "diplomacy",
    title: "Terms of peace",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Negotiate a six-turn truce or commercial pact from the game menu or faction standings.",
    notes: [
      "Offer a rival gold for peace. A trade pact also pays both factions for loaded deliveries.",
      "Human captains have three turns to respond. A faction may hold one agreement at a time.",
    ],
  },
  {
    id: "special-training",
    title: "Veteran crews and marine detachments",
    status: "unearthed",
    date: "2026-12-22",
    summary: "Give your barracks a purpose beyond training speed.",
    notes: [
      "Raise sailors quickly at a cost to happiness, or invest in veterans who grant new ships experience.",
      "Train marines for sieges and assaults while keeping sailors available for the fleet.",
    ],
  },
  {
    id: "honors",
    title: "Hall of Fame",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Compare the last 24 campaigns on this device and revisit your favorite maps.",
    notes: [
      "Review your fleet, ports, deliveries and battles after victory or defeat.",
      "A distinguished crew and its first recorded engagement stay in the Hall of Fame.",
      "Replay a solo map with the original rules and choose a new faction.",
    ],
  },
  {
    id: "rival-difficulty",
    title: "Choose your rivals’ difficulty",
    status: "unearthed",
    date: "2026-12-22",
    summary: "Choose Cadet, Captain or Admiral when starting a solo campaign.",
    notes: [
      "Admirals expand sooner, build larger fleets and avoid fights at poor odds.",
      "Rivals pursue merchant deliveries and larger territories under the corresponding victory rules.",
    ],
  },
  {
    id: "admiralty-drafts",
    title: "Keep your place in the Admiralty",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Review the treasury and issue port orders without losing unfinished edits.",
    notes: [
      "Open sections stay expanded when you sort the ledger or place orders. Governor drafts stay with the selected port while its saved policy is unchanged.",
    ],
  },
  {
    id: "title-detail",
    title: "From campaign to combat",
    status: "unearthed",
    date: "2026-12-22",
    summary: "Review your campaign rules and compare squadrons before battle.",
    notes: [
      "New title screen controls, clearer faction choices and larger touch targets.",
      "Watch squadron power and hull totals update as you choose ships, officers and training.",
    ],
  },
  {
    id: "command-detail",
    title: "Orders from the quarterdeck",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "See your objective, rivals and production settings at a glance in the campaign menu.",
    notes: [
      "Compare faction progress, treaty costs and remaining terms. Research now distinguishes active work, completed fields and doctrines.",
      "Open custom rules from New solo campaign. The handbook now covers governors, research, dispatches and advanced resources.",
    ],
  },
  {
    id: "port-polish",
    title: "Port ledgers and fleet orders",
    status: "unearthed",
    date: "2026-12-22",
    summary:
      "Check shipyard supply, treasury expenses and crew training at a glance.",
    notes: [
      "Supply meters and queue labels show which ports need attention. Inspect income, wages, maintenance and net gold in the Treasury.",
      "Roomier mobile map controls, readable fleet panels and separate scrolling for wide tables.",
    ],
  },
  {
    id: "captains-desk",
    title: "The captain’s desk",
    status: "unearthed",
    date: "2026-12-23",
    summary:
      "Hoist the black flag. Your ship register, port accounts and sailing orders now share the captain’s chart table.",
    notes: [
      "Look for the galleon to inspect fleets, the fort to visit ports, cargo to arrange trade and the book to read your log.",
      "Open the ship register to compare plans on parchment. A red leather tab marks the page you’re reading.",
    ],
  },
  {
    id: "wild-shores",
    title: "Beyond the soundings",
    status: "unearthed",
    date: "2026-12-23",
    summary:
      "Race rival captains to an explorer’s find. Mark the advancing edge of a storm and watch for whales on a long crossing.",
    notes: [
      "Storms can hold position or travel two hexes between active turns. Amber dashes mark the water they’ll enter next.",
      "Discover basalt spires, salt flats, mangrove deltas and sheltered beaches for hull repairs.",
      "Follow the red star in the ledger to establish an outpost before the prize expires. The founding ships remember their landfall.",
      "Finish within one hex of a whale pod in calm water to fish for up to eight stores.",
    ],
  },
  {
    id: "sea-music",
    title: "Music between the waves",
    status: "unearthed",
    date: "2026-12-23",
    summary:
      "Listen for gulls over open water and the wash of surf as you close in on an island.",
    notes: [
      "Deep Soundings, The Privateer, Lantern Watch and The Western Passage drift in and out as you sail. Use Next track to bring the music back early.",
      "To Leeward takes over in manual and Fog Salvo battles. The sea gets quieter to make room for the guns.",
      "Mix sea ambience, music and effects separately under Settings or Audio settings.",
    ],
  },
  {
    id: "history",
    title: "Captains and their ships",
    status: "unearthed",
    date: "2026-12-23",
    summary:
      "Follow the brass ! to read about the people and vessels behind your fleet.",
    notes: [
      "Read six accounts of Royal Navy service in the ship register, from a rescue in Plymouth Sound to an open boat voyage across the Pacific.",
      "Browse all six designs from the shipyard or the faction list. Compare how each navy might use the same hull in Blackwake.",
      "Open a source for further reading, or close the page to return to your orders.",
    ],
  },
  {
    id: "navies",
    title: "Navy groups and admirals",
    status: "unearthed",
    date: "2026-12-23",
    summary:
      "Give several fleets a shared admiral while keeping each captain at the helm.",
    notes: [
      "Open Fleets and choose Navy groups & admirals. Each fleet needs at least one captain.",
      "Preview power, speed and stores for every fleet before choosing a commander. Each admiral brings a benefit and a cost to every ship.",
      "A fleet that retreats with its captain keeps its place through repairs.",
    ],
  },
  {
    id: "online-play",
    title: "Online matches",
    status: "buried",
    when: "Planned",
    summary:
      "Sail with friends across the internet without running your own server.",
    notes: [
      "For now, the host can run a private match on a trusted network. See Invite friends in the README.",
    ],
  },
  {
    id: "accounts",
    title: "Captain accounts",
    status: "buried",
    when: "Planned",
    summary:
      "Sign in to keep your captain, campaigns and seats across browsers and devices.",
    notes: [
      "For now, browser campaigns are saved on the device where you started them.",
    ],
  },
];

const label: Record<Dig, string> = {
  unearthed: "Released",
  digging: "In progress",
  buried: "Planned",
};
type Filter = Dig | "all";
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export function when(e: Entry) {
  if (!e.date)
    return e.when ?? (e.status === "digging" ? "In progress" : "Planned");
  const [y, m, d] = e.date.split("-").map(Number);
  return d + " " + months[m - 1] + " " + y;
}
// An update counts as news again when its status changes.
export const signature = (e: Entry) => e.id + ":" + e.status;
export const latest = () =>
  [...entries].reverse().find((e) => e.status === "unearthed") ?? entries[0];

// Group upcoming features first and show releases in reverse publication order.
const groups: Dig[] = ["digging", "buried", "unearthed"];
export function archive(filter: Filter = "all", query = "") {
  const needle = query.trim().toLowerCase();
  return groups.flatMap((status) => {
    if (filter !== "all" && status !== filter) return [];
    const rows = entries.filter(
      (e) =>
        e.status === status &&
        [e.title, e.summary, ...e.notes, when(e)].some((line) =>
          line.toLowerCase().includes(needle),
        ),
    );
    return status === "unearthed" ? rows.reverse() : rows;
  });
}
const symbols: Record<string, string> = {
  soundtrack: "music",
  "sea-music": "music",
  history: "fleet",
  navies: "fleet",
  storms: "storm",
  "wild-shores": "compass",
  officers: "crown",
  "online-play": "multi",
  accounts: "hp",
  "land-sieges": "sword",
  "fog-salvo": "target",
  "standing-orders": "routes",
  "coastal-defenses": "hp",
  "battle-reports": "bars",
  "browser-edition": "mouse",
  refits: "improve",
  charters: "fleet",
  harbor: "ports",
  "maiden-voyage": "fleet",
  paintings: "compass",
  "title-screen": "compass",
  "captains-desk": "compass",
};
function painting(e: Entry) {
  switch (symbols[e.id]) {
    case "sword":
    case "hp":
    case "target":
    case "bars":
    case "storm":
      return "broadside";
    case "crown":
    case "compass":
    case "routes":
      return "watch";
    case "ports":
    case "multi":
    case "improve":
    case "music":
      return "lanterns";
    default:
      return "passage";
  }
}

function story(e: Entry) {
  return `<div class="storyArt" style="background-image:url('images/paintings/${painting(e)}.webp')">
    <div class="storyMeta ${e.status}"><span>${label[e.status]}</span>${when(e) !== label[e.status] ? esc(when(e)) : ""}</div>
    <h3>${esc(e.title)}</h3>
    </div>
    <div class="storyText">
      <p>${esc(e.summary)}</p>
      <h4>${e.date ? "Release notes" : "Current options"}</h4>
      <ul>${e.notes.map((text) => `<li>${esc(text)}</li>`).join("")}</ul>
    </div>`;
}

export function renderAtlas(node: HTMLElement, news: Set<string>) {
  let current =
    [...entries].reverse().find((e) => news.has(signature(e))) ?? latest();
  let filter: Filter = "all";
  let results = archive();
  const filters: Filter[] = [
    "all",
    ...groups.filter((s) => entries.some((e) => e.status === s)).reverse(),
  ];
  node.classList.remove("browsing");
  node.innerHTML = `<div class="newsHead">
    ${rose}<div><small>Blackwake</small><h2 id="atlasTitle">Roadmap &amp; news</h2></div>
    <button data-menu="main">${icon("arrow")} Main menu</button>
    </div>
    <div class="newsBody">
      <div class="archivePane">
        <div class="newsFilters" role="group" aria-label="Filter updates">
        ${filters.map((k) => `<button data-filter="${k}">${k === "all" ? "All" : label[k]} <span>${archive(k).length}</span></button>`).join("")}
        </div>
        <label class="newsSearch">${icon("search")}<input type="search" aria-label="Search updates" placeholder="Search updates" autocomplete="off"></label>
        <div class="newsList" role="region" aria-label="Updates"></div>
      </div>
      <button class="browseNews" data-browse>${icon("menu")} Browse updates</button>
      <div class="newsStory">
        <div class="newsReader" role="region" aria-label="Update details" aria-live="polite" tabindex="0"></div>
        <div class="newsNav"><button data-step="-1">${icon("arrow")} Previous</button>
        <span></span><button data-step="1">Next ${icon("arrow")}</button></div>
      </div>
    </div>`;
  const list = node.querySelector<HTMLElement>(".newsList")!;
  const reader = node.querySelector<HTMLElement>(".newsReader")!;
  const search = node.querySelector<HTMLInputElement>("input")!;
  const nav = node.querySelector<HTMLElement>(".newsNav")!;
  function read() {
    const i = results.indexOf(current);
    reader.innerHTML = i < 0 ? "" : story(current);
    reader.scrollTop = 0;
    node.classList.toggle("noNews", i < 0);
    for (const button of nav.querySelectorAll<HTMLButtonElement>("button")) {
      const entry = results[i + Number(button.dataset.step)];
      button.disabled = !entry;
      button.title = entry?.title ?? "";
    }
    nav.querySelector("span")!.textContent = i + 1 + " / " + results.length;
    for (const row of list.querySelectorAll<HTMLElement>("[data-update]")) {
      const active = row.dataset.update === current.id;
      row.setAttribute("aria-pressed", String(active));
      if (active) row.scrollIntoView({ block: "nearest" });
    }
  }
  function populate() {
    results = archive(filter, search.value);
    if (results.length && !results.includes(current)) current = results[0];
    node
      .querySelectorAll<HTMLElement>("[data-filter]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.filter === filter)),
      );
    let last: Dig | undefined;
    list.innerHTML =
      results
        .map((e) => {
          const section =
            last === e.status ? "" : `<h4>${label[e.status]}</h4>`;
          last = e.status;
          return (
            section +
            `<button data-update="${e.id}" class="newsRow ${e.status}">
        ${icon(symbols[e.id] ?? "log")}<span>${esc(e.title)}${when(e) === label[e.status] ? "" : `<time>${esc(when(e))}</time>`}</span>
        ${news.has(signature(e)) ? '<b class="fresh">New</b>' : ""}
      </button>`
          );
        })
        .join("") ||
      '<div class="newsEmpty" role="status">No matching updates<button data-reset>Show all updates</button></div>';
    list.scrollTop = 0;
    read();
  }
  search.oninput = populate;
  node.onclick = (event) => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    const data = button.dataset;
    if (data.browse !== undefined) {
      node.classList.add("browsing");
      const active = list.querySelector<HTMLElement>('[aria-pressed="true"]');
      active?.focus({ preventScroll: true });
      active?.scrollIntoView({ block: "nearest" });
    } else if (data.filter || data.reset !== undefined) {
      filter = (data.filter ?? "all") as Filter;
      if (data.reset !== undefined) {
        search.value = "";
        search.focus();
      }
      populate();
    } else if (data.update || data.step) {
      const next = data.update
        ? results.find((e) => e.id === data.update)
        : results[results.indexOf(current) + Number(data.step)];
      if (!next) return;
      current = next;
      node.classList.remove("browsing");
      read();
      if (!button.offsetWidth || button.disabled)
        reader.focus({ preventScroll: true });
    }
  };
  populate();
}
