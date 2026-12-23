# Blackwake

A playable browser strategy game for one to four captains. Three pirate factions compete with the British Empire on a seeded 80 × 56 hex map. The first faction to hold eight ports or eliminate all opponents wins.

## Quick start

Use Node.js 22 and npm. Extract the source archive into a writable directory. Open a terminal in the directory containing `package.json` and run

```sh
npm ci
npm start
```

Open [Blackwake](http://localhost:3000). On Windows you can also double-click **Play.cmd**. Choose Solo for local play or Host for a private network match. The first launch needs an internet connection for the packages. The game serves the artwork and fonts locally.

## Play in the browser

The web version at [tgsdevelopment.github.io/rts](https://tgsdevelopment.github.io/rts/) needs no install. It runs the full engine in the page for solo campaigns against computer captains. **Game menu → Resume saved game** reopens up to six recent campaigns stored in that browser. Multiplayer needs the Node server described below.

Changes reach `main` through pull requests. Every pull request and every push to `main` runs the full CI suite in `.github/workflows/ci.yml`, and the site redeploys only after it passes on `main`. Run `npm run pages` to build the same static site into `site/`.

## At the captain’s desk

The painted tools above the chart open your **fleets** (galleon), **ports** (fort), **trade routes** (cargo) and **captain’s log** (book). Select a fleet and open **Overview** to inspect its ships. Red leather marks the current tab. Choose **Tech tree** to see the selected ship’s upgrades and the routes each choice closes.

## Sound

Open **Settings** on the title screen or **Audio settings** during a campaign to mix **Music volume**, **Sea ambience** and **Sound effects** independently. Set any slider to zero to mute it. This browser remembers all three settings. Sound begins on your first interaction and pauses when the tab is hidden.

Listen for water against the hull and occasional gulls. Zoom in over an island to hear waves breaking on the beach. Four sailing pieces play in shuffled order with stretches of sea ambience between them. Choose **Next track** to start a piece early. Manual and Fog Salvo battles have their own score. See [the recording notes](docs/AUDIO.md) for credits, timing and playback checks.

## Roadmap and news

Choose **Roadmap & news** on the title screen. Browse planned features and recent releases, or search titles, summaries and notes. **Previous** and **Next** follow the filtered list. On phones, **Browse updates** returns to the list and keeps your search. The game marks additions and status changes **New** until your next visit.

To publish an update, edit `entries` in `src/client/menu/roadmap.ts`. Keep released entries in chronological order. Use the original status keys `buried` (planned), `digging` (in progress) or `unearthed` (released) and give released features a `date`. Keep each entry's ID stable so returning players see changes in status. Run `npm test` to check the entries.

## Invite friends

1. One player runs `npm run host` after `npm ci`. This starts the server on all network interfaces. Use a trusted LAN or a shared private VPN. Keep that terminal open.
2. The host opens [the game](http://localhost:3000), clicks **Multiplayer**, chooses a captain name and a unique match password of 6–100 characters, then clicks **Create private match**.
3. Share the reachable network address printed in the terminal, the six-character match code and the password privately. The host's localhost address always points to the device using it.
4. Friends can open that network address directly. They can also extract their own copy of the same source, run `npm ci` and `npm start`, then open localhost. In **Multiplayer**, enter the host address, for example `192.168.1.42:3000`, password and match code, then choose **Join match**.
5. Pick factions in the lobby. The host clicks **Start match** when everyone has joined. AI controls empty seats. New seats are closed once play begins.

Everyone issues orders simultaneously. **End Turn** locks your orders until everyone has finished. Orders take effect in server arrival order. When a battle begins, the campaign pauses for everyone. Only the two participants receive battle updates. Other captains can review their charts during the pause.

### Connections and saves

- A match code identifies a room on one server. For friends in different homes, use a reachable private network address such as the host's VPN address. This package has no public lobby or internet relay. Direct HTTP and WebSocket traffic is unencrypted. Keep the listener on a trusted network and avoid public port forwarding. The server stores a password hash.
- The host can set `HOST` to a specific interface and `PORT` to a different port before launch. If the firewall asks, restrict access to the private network you are using.
- Campaigns are saved under `saves/` on the host. A reload resumes the tab's seat. Use **Game menu → Resume saved game** for the 12 most recent seats in the same browser profile and site address. The host must still have the save file. To restart, run the server again in the same folder. Manual combat checkpoints every five seconds. If the process is interrupted, the most recent orders may need to be repeated.
- Seat keys are private. Share only the source archive. Keep `saves/` and browser storage private. Clearing browser storage loses access to a seat. The host can permanently replace an offline guest with AI from **Multiplayer**. If the host drops out, they must reconnect for the group to continue.
- Stop the server with Ctrl+C.

## Captain’s chart

The game opens on the table in the captain’s quarters. The chart and sea use the same selection and orders. Click a fleet, then a dotted hex to sail. Select a nearby island or enemy for other orders. Drag the map to pan and scroll to zoom. The browser remembers the last view.

| Key | Action |
| --- | --- |
| F1 / F2 | Open the captain’s chart / sea view |
| F3 | Toggle supply scores in place |
| F4 | Toggle trade lanes, escorts and supply assignments |
| F5 | Pacts — rival fleets and ports, offers and turns left on agreements |
| F6 | Output — gold, timber and stores after upkeep per turn at your ports |
| F7 | Power — fleet power and coastal battery strength (B), with hull and battery bars |
| F8 | Storms — predicted eye positions by turn and risk per ship at your fleets’ current positions |
| M | Switch between the paper chart and animated sea |
| L | Toggle the quartermaster’s ledger |
| O | Fit your holdings in view. Click a label to return to a fleet or port |
| N | Select the next mobile fleet |
| F | Open the fleet list |

Use the bottom-right minimap to jump across the world. Its frame shows the current view. Fold it to keep just the shortcuts. Small screens start with a folded-map button at the upper right. Select one overlay at a time in either view. Press its key again or tap the legend to clear it. Trade lanes stay independent. **Diplomacy** opens negotiations from the Pacts overlay. An offer leaves the two sides hostile until accepted. **Find storm** cycles through the forecasts. Routine storm warnings stay visible with the overlay off. Use the buttons if your browser or keyboard reserves a function key.

The ledger shows movement, hull condition, remaining stores, endurance in hexes, port income, commercial cargo, gold per delivery and escort status. A warning flags visible enemies within three hexes of a planned lane. The trade-lane button hides or restores dashed routes and escort links. Routes are projections across known geography. A convoy may detour around traffic or uncharted land.

### Fog of war

- Scouts see five hexes, naval bases four, all other fleets and outposts three. Lighthouses add one hex per improvement level. Your fleets and ports share sight. Move in short legs to scout beyond the visible area without ending the turn.
- Hatched parchment or dark water indicates unexplored territory. Visited islands remain on your chart. Faded marks show the last known owner and turn, with no live updates until you return. Enemy fleets disappear immediately outside sight.
- Each seat receives a filtered world, private journal and battle reports. Total port counts remain public for the victory race. The host still has the full simulation and saves, so use a trusted host. Older saves begin with the current sight of their fleets and ports.

## First voyage

- The starting fleet is selected. Click a dotted hex to sail. Drag to pan, scroll to zoom and click the compass map to jump. The toolbar opens fleets, ports, routes and the log. **F** opens the fleet.
- For Blackwake, select **Windrunner** below the flagship, move to the water just left of **Palm Key**, then click the island. An outpost requires one movement point, 120 gold, 35 timber and 10 crew. Click a friendly port to recruit, build ships or upgrade. To take an enemy port, clear the coast and select **Begin land siege**. Bring enough stores for the landing party and leave a second fleet free to intercept relief ships.
- **Golden Gull** begins next to your cove. Select it, choose **Set trade route**, then pick your new port. Ships shuttle supplies between friendly ports up to 32 hexes apart. Deliveries earn gold. The dashed line shows the planned lane. Ships detour around traffic. Select a neighboring scout, brig or frigate to escort an active merchant. The escort takes incoming attacks first.
- Open **Automation** on a free fleet to explore with its remaining moves each turn. Explorers chart new water, avoid nearby enemies and keep a route back to a stocked harbor. The ledger shows their current assignment.
- Set **Auto resupply** between 10% and 90% of the recipient’s capacity. At or below the threshold, a mixed fleet sends one supply ship to the nearest reachable stocked friendly port. A lone supply ship can serve another fleet. The ship spends stores, can be intercepted and plots a fresh course to the recipient each turn. It rejoins its original fleet or transfers stores to the assigned fleet while keeping a return reserve. Leave enough supplies for the trip out. Recall a detached ship from Automation.
- **Providence** is a supply fleet. Bring it alongside a low ship and select **Supply**. The supplier keeps 10 units in reserve. Adjacent friendly ports replenish ships between turns from local stocks. The supply counter in the header totals the stocks of all your ports.

## Explorers’ reports

The first public survey arrives on turn 4, 5 or 6, depending on the seed. Every ten turns from then on, explorers look for a different unclaimed island outside current sight, at least eight hexes from any settlement. They favor locations that several factions can reach. A survey reveals one island to all captains. Nearby water and rival fleets stay under the usual fog of war.

Select the report or open **Ledger → Explorers’ report** to find the red star. The first captain to establish an outpost there during the eight-turn window gets the reported find. Bring 120 gold, 35 timber and 10 crew, and keep one move in reserve. The last listed turn counts. A pay chest holds 240 gold, a wreck holds 120 gold and 70 timber, and a smuggler’s cache holds 180 gold and 35 timber. Every ship in the founding fleet records the landfall in **Analytics**. If nobody arrives in time, the island stays charted and open to settlement.

Whale pods follow fish through the archipelago. The ledger lists pods in sight. Finish on their hex or beside them to net up to eight stores per fleet before the pods move. Neither the fleet nor the pod can be inside an active storm. Multiple pods never stack.

## Weather watch

Check **Ledger → Weather** for storm locations, active turns, radius and the number of your fleets and trade routes in each area. Select a forecast to center the chart. A dashed boundary gives one turn of warning. The solid blue area is active for three turns. Some storms remain stationary. Others advance two hexes between active turns. Amber dashed hexes mark the incoming edge, and the stamp shows the next center and turn. Check both the current and incoming areas before ending a voyage. All captains receive the same forecasts, including across unexplored water.

Sailing into, within or out of a storm costs two movement points per hex. A fleet with only one move left can still sail one hex. Automated orders and escorted trade follow the same rule. Food costs depend on distance sailed.

Every ship ending a turn inside rolls separately for 6–14 hull damage. A ship cannot fall below 1 HP from weather alone. Shelter applies beside any established outpost or base, including an enemy port. Unclaimed islands give no protection.

| Location | Risk per ship | With Edward Pellew |
| --- | ---: | ---: |
| Open water | 40% | 20% |
| Adjacent to a port | 10% | 5% |

**Overview → Analytics** tracks each ship’s turns in storms and hull damage before repairs. Damage reports go to the owner's log. Reloading preserves both the forecast and the rolls for that turn.

## Ship register and captains

Select the brass **!** beside a captain or ship to open a historical account with links for further reading. **Previous** and **Next** turn the pages. On ship pages, the **In Blackwake** selector compares all four factions without changing your campaign. Use **×** or Escape to return. You can also browse the ships beside each faction on the new campaign screen, or read about your selections in the battle simulator.

In **Overview → Captains**, select a ship in the register. Use the two name fields to rename the fleet or the selected ship independently. Clear the ship name to restore its class label. The registry number, name, captain and service record stay with a ship when it detaches, joins a fleet or makes a supply run.

Each faction has access to the same six Royal Navy officers. Each player can assign a given officer to one ship at a time. Relieve a captain to post them elsewhere. When a ship is lost, its slot in the roster reopens. Bonuses apply to the commanded ship. Campaign speed is still limited by the slowest ship in formation and extra movement becomes available next turn.

The roster draws on different periods of Royal Navy service. The links below document the historical background at Royal Museums Greenwich. The bonuses are game design choices.

| Officer | Service | Game bonuses |
| --- | --- | --- |
| Horatio Nelson | [Boarding actions at Cape St Vincent](https://www.rmg.co.uk/collections/objects/rmgc-object-147864) | +5 power and 0.4 s faster reload |
| James Cook | [Survey voyages in Endeavour](https://www.rmg.co.uk/collections/research-guides/research-guide-n2-captain-james-cook) | +2 sight hexes and +20 gun range |
| Edward Pellew | [Rescue at the wreck of Dutton](https://www.rmg.co.uk/collections/objects/rmgc-object-148386) | Half storm risk and +12 battle repair |
| Thomas Cochrane | [Speedy and El Gamo](https://www.rmg.co.uk/collections/objects/rmgc-object-147935) | +1 campaign speed and +12°/s turn rate |
| Cuthbert Collingwood | [The leeward column at Trafalgar](https://www.rmg.co.uk/collections/objects/rmgc-object-12040) | +30 gun range and 0.8 s faster reload |
| William Bligh | [The voyage in Bounty’s launch](https://www.rmg.co.uk/collections/objects/rmgc-object-68956) | +1 sight hex and −1 store per hex, minimum 1 |

## Navy groups and admirals

Open **Fleets → Navy groups & admirals**. Assign a captain to at least one ship in each fleet, choose **Form group**, name it and select the fleets. You can appoint an admiral immediately or leave the post open. The preview shows each fleet's power, speed and stores per hex. Each fleet keeps its own movement, automation and battle orders.

The three admirals are fictional. Each player can post each admiral to one group at a time. Their effects apply once to every ship in the group, including ships without captains, and stack with captain and refit bonuses.

| Admiral | Benefit per ship | Cost per ship |
| --- | --- | --- |
| Eleanor Vane | +4 power | −1 campaign speed |
| Silas March | +1 campaign speed | −3 power |
| Mara Reed | −1 store per hex, minimum 1 | −2 power |

Use **Manage** to release or add fleets, change admirals, rename or disband. Speed penalties cap remaining movement immediately. Reassigning the admiral cannot restore moves this turn. A speed increase grants extra movement next turn. Newly commissioned and merged ships follow the receiving fleet's orders. Detached ships sail independently. A retreating fleet keeps its group through repairs if a captain returns with it. Losing the last captain releases that fleet and empty groups dissolve.

## Fleet command

Each token represents one to five ships. Starting flagships and raiding squadrons have two brigantines and a scout. Open **Overview** to inspect individual hulls. To try the editor immediately, select Golden Gull at the cove or sail The Black Viper two spaces west. Select **Overview → Organize**. You can also open the port and choose any docked fleet.

- Commission ships directly into your fleet, combine two fleets docked at the same port or detach one hull into a free berth. Cancel merchant and escort orders before reorganizing. The same port level requirements apply to individual commissions and full fleet launches.
- A fleet takes its slowest ship's movement and loses one hex per additional ship, down to one move per turn. For example, a brigantine moves five hexes, two brigs move four and a five-ship battle fleet moves one. Reorganizing cannot restore spent movement. Fleet power is the sum of individual gun ratings and experience bonuses.
- Stores are pooled. Consumption per hex is the sum across all vessels. Detached ships take a share proportional to hold capacity and retain damage and XP. Any fleet with a supply ship can replenish others. Any fleet with a merchant can run a route.
- Ships sail along the server's recorded path. The animation shows travel over each hex. The campaign server commits the destination and costs when it accepts the order.
- Older saves load as one-ship fleets. An old in-progress duel returns to the choice of battle mode. Start a new campaign for the three-ship starting squadrons.

| Class | Movement | Supply per hex | Full range | Crew | Power |
| --- | ---: | ---: | ---: | ---: | ---: |
| Scout sloop | 7 | 1 | 60 | 12 | 15 |
| Brigantine | 5 | 3 | 20 | 30 | 26 |
| Frigate | 5 | 5 | 13 | 55 | 36 |
| Ship of the line | 4 | 8 | 10 | 85 | 62 |
| Supply ship | 6 | 2 | 85 | 18 | 10 |
| Merchant | 6 | 2 | 40 | 16 | 12 |

## Fleet campaigns

Each fleet can carry one charter across turns. Select a fleet alongside a friendly port and open **Overview → Campaigns**. Golden Gull can take The Spice Run immediately. The chart ledger and selected fleet track progress. Sail back to any friendly harbor to collect 240 gold and 55 timber or give each ship 60 XP.

| Charter | Mission | Permanent fleet honor |
| --- | --- | --- |
| Beyond the Soundings | Sail a scout past three different unclaimed islands | One extra hex of sight |
| A Flag in the Sand | Establish an outpost, then build a coastal defense there | New outposts founded by this fleet start with 25 extra stores |
| The Spice Run | Make three deliveries with cargo aboard | 20 extra gold per delivery |
| The Red Pennant | Win two battles with the same fleet | Each future win grants 10 extra XP per survivor |

Each fleet can earn each honor once. Merging fleets combines honors. Newly detached ships form a fresh fleet. Finish or abandon a charter before detaching ships or merging its fleet into another. Losing an unfortified settlement resets its charter objective.

## Ship upgrades and analytics

Select a fleet and open **Overview**. Select any vessel in the ship register to inspect its rig, gun ports, handling, damage, repair strength and installed equipment. The header shows the fleet totals. Each ship has a permanent registry number, including ships of the same class.

**Tech tree** shows the selected design’s fittings, XP requirements, costs and stat changes. Install at a friendly port after ending trade or escort assignments. At each fork, choosing one side permanently closes the other and every fitting that depends on it. Older ships retain the effects of previously installed equipment.

| Design | Available fittings | Example choice |
| --- | --- | --- |
| Scout sloop | 10 | Carry topsails for speed or fit another gun deck. Survey crews can extend sight or improve handling. |
| Merchant | 15 | Protect valuable cargo for extra delivery income or run faster with stern guns. |
| Supply ship | 15 | Carry extra tow gear for rescues or stretch provisions and expand the hold. |
| Brigantine | 20 | Trade speed for a tighter turn, or range for heavier shot. |
| Frigate | 30 | Royal sails open Pursuit. Carronades open Boarding. |
| Ship of the line | 40 | Choose Command or Citadel on the upper deck and Artillery or Fire control through gunnery. |

| Tier | Crew XP | Gold | Timber | Minimum facility |
| --- | --- | --- | --- | --- |
| I | 0 | 55 | 15 | Outpost |
| II | 10 | 105 | 30 | Outpost |
| III | 30 | 175 | 50 | Naval base |
| IV | 50 | 200 | 55 | Naval base |
| V | 80 | 240 | 65 | Naval base |
| VI | 120 | 310 | 85 | Naval base |

**Automation → Train fleet** gives each crew 2 XP per idle turn up to 40 XP. The fleet needs a full turn of movement and consumes one hex worth of supplies. Movement pauses training. Combat ends it. Training stops automatically when all crews reach the limit. Crews retain their XP when installing equipment.

Each installation raises the ship’s rank by one. A multi-ship fleet shows its highest ship rank. Hull reinforcements preserve existing damage. Expanded holds start empty. Extra campaign movement becomes available next turn. Fleet sight uses the longest sight range among its ships.

Each navy can commission **one ship of the line** across all ports, including staged orders, ships under construction and vessels returning for repairs. Its base hull is 245 and its power is 62. Captured orders wait for the existing capital ship to leave service. Existing fleets keep their ships.

**Analytics** compares broadside damage per second and shows the fleet’s remaining range. The crew log keeps its first recorded engagement and the eleven most recent ones, including rescues and retreats. Each ship keeps its distance sailed, victories, manual battle damage and volley accuracy across merges and detachments. Charts use the current fleet and up to 29 previous turn endings. Existing saves start collecting these records when resumed. Rivals can inspect visible equipment and rank. Service records and fleet histories remain private.

## Harbor and port levels

The number on each port shows its development level. Each improvement level counts once, including upgrades already present in a saved game. Upgrading to a base keeps your improvements and grants at least level 3.

| Level | Requirement | Additional designs |
| --- | --- | --- |
| 1 | Establish an outpost | Scout sloop, merchant, supply ship |
| 2 | Build two outpost improvements | Brigantine |
| 3 | Build a naval base | Frigate |
| 4 | Reach four total improvement levels at a base | Ship of the line |

Select **Harbor** to inspect each design’s profile, upper deck and starting stats. The illustrations show the layout schematically. The ship fires a single broadside per reload, with damage based on its power and angle of attack. Deck gun symbols show positions and do not fire separately.

Use **Queue ship** for a single hull or **Stage ship** to plan a mixed fleet of up to five. **Queue fleet** orders all staged ships as one project. Unsubmitted drafts disappear when the port closes. Each shipyard has five project slots. Gold and timber are paid on ordering. Crew are drawn from the shared reserve on completion. A finished project waits for crew and a free berth. A commission from Organize joins the designated fleet if it is still alongside, free and has room. Otherwise the ship launches separately.

## Solo campaign rules

In **New campaign**, expand **Campaign rules & map seed** before choosing a faction. Pick starting reserves, storm frequency, island density and production pace. Enter an optional map seed (0–4294967295) to replay a layout with the same density. Combat outcomes can still differ.

Choose eight or sixteen ports, 1,000 delivered stores, 12 naval victories or the highest score after 60 turns. Score awards 100 per port, 30 per victory and one per ten stores delivered. A tie continues until broken. Eliminating every rival wins under any rule. Open **Faction standings** for the current race. Older saves and private rooms use standard settings.

### Computer captains

Choose **Cadet**, **Captain** (default) or **Admiral** under **Rival difficulty**. Rivals can settle new islands every six, four or two turns respectively. Their normal fleet targets are four, five and seven. Admirals avoid initiating fights below 35% projected odds, seek frigates and train veterans when they can afford them. They use the regular prices, crew, production queues and resources.

Trade rivals aim for three merchants once they can connect ports, with two additional fleet slots in their plans. Empire, naval and timed-score rivals can expand to sixteen ports through settlement. Naval rivals also replace lost scouts for longer patrols. Idle tenders seek out stranded ships.

## Shipyards and crew training

In **Overview**, train sailors in parallel with ship construction. Training reserves local settlers immediately and adds crew only upon graduation. Each queue works on its first order and completes at most one per turn. Training finishes before launches. Choose **Move first** to switch projects without losing progress. **Overtime** buys one extra shift for 50 gold and 15 local stores once per port per turn. Launches and graduation still happen at turn end. Cancellation refunds the unworked fraction of gold and timber and returns trainees to the island.

- Scouts require 16 work, merchants 24, supply ships 30, brigs 36, frigates 70 and ships of the line 120. Fleet orders add the individual requirements. A training class takes 20 work.
- Port levels 1–4 provide 10, 12, 14 and 16 work per turn. Each drydock tier adds 2 shipbuilding work. Each barracks tier adds 3 training work. Labor shortages cut output by up to 30% and happiness below 40 costs 15%.
- Local stores contribute up to 50 supply points, one per two stores. Over the last five turns, delivered cargo contributes up to 30 points at 0.6 per store and each distinct supplying port contributes 10, up to 20. Every 20 points improves the modifier by 2 work, from −4 through +4. Empty routes earn nothing. Estimates assume current conditions and timely launches.
- Sieges halt both queues. Capturing a port returns trainees to the population and transfers hull projects with 75% of their progress. Each project loses its old fleet assignment.

### The Admiralty

Open **Ports → The Admiralty**, use the ledger or press **P**. Sort by production capacity, supply, queued hulls, trainees, stores or income. Choose a port to manage both queues. **Supply map** shows scores on friendly ports in both map views. A cross indicates a siege. Tap the legend to close the overlay.

**Governor** in the Admiralty can automatically order one ship design and train sailors at the selected port. Set a faction-wide ship target, a spare crew target after outstanding commissions and a minimum gold reserve. Zero disables either target. The governor checks all pending orders and only fills idle queues. Automatic recruitment leaves at least 20 settlers. Stopping new orders leaves existing projects in place. Capture removes the former governor.

## Story dispatches

From turn 4 and every seven turns thereafter, an open port can send a private dispatch to the **Captain’s log**. A gold mark signals an unanswered message. The story reflects storms, shortages, deliveries or construction. Take the immediate payment, fund the project or let it expire. A funded choice resolves three turns later. A lost or besieged harbor cannot pay out. Read the outcome in **Campaign history** inside the log.

Disable story events before starting a solo campaign through **Campaign rules & map seed**. Campaigns saved before story events were added keep them off.

## Advanced economy

Choose **Iron, powder & wages** under solo campaign rules. The Admiralty’s Treasury displays the last 30 balances and sells 10 iron or powder for 60 gold with an open supplier. Standard rules and older saves have no upkeep or strategic resource requirements.

Iron is paid when ordering hulls. Attacking or bombarding uses one powder per ship, two for each frigate and three for each ship of the line. Defense costs no powder. Each open outpost supplies 1 iron and each base 2. Each drydock tier adds 1, an arsenal adds 2. Each open port also supplies 1 powder, each barracks tier adds 1 and a fortress adds 2.

Wages cost one gold per 30 assigned crew rounded up. Posted officers cost two gold each. Maintenance costs one per ship, two per frigate and four per ship of the line. Expenses settle after port income. Any unpaid balance carries over. The top bar forecasts net recurring income before trade, prizes and outstanding debt.

## Diplomacy

Open **Diplomacy** from the game menu or faction standings. Offer a six-turn truce for 90 gold or a trade pact for 150 gold. The other captain receives the payment on acceptance. AI captains accept eligible agreements immediately. Human offers stay private for three turns and can be refused or withdrawn. Each faction has one diplomatic slot.

Peace prevents direct attacks, bombardment, sieges and coastal battery fire between the signatories. End an existing siege between them before negotiating. Commercial partners also earn 20 extra gold on their own loaded deliveries as long as the other party holds a port.

## Special training

Open **Special training** in a port or the Admiralty. Courses use the regular class size and share the training queue. Every order needs ten settlers left at home.

| Course | Barracks | Work | Recruitment cost | Result |
| --- | --- | --- | --- | --- |
| Pressed sailors | Any | 8 | Half, rounded up | Regular crew. Requires 40 happiness and costs 15 happiness immediately, even if cancelled. |
| Veteran sailors | 1 | 40 | Double | New ships gain up to 60 XP based on the proportion of veterans in the order. |
| Marines | 2 | 32 | 1.5×, rounded up | Two landing strength per recruit. |
| Elite marines | 3 | 48 | Double | Three landing strength per recruit. |

Ships take veteran sailors first. Landings and assaults spend dedicated marine strength first, then ordinary sailors and finally veterans. Marines never fill ship berths or a governor's crew reserve.

## Research and naval doctrine

Choose **Research & doctrine** in the Admiralty. Each of six fields has two levels. Spend 85 gold and 30 research for the first level or 180 gold and 70 research for the second. One open port provides 5 research a turn, and each of the first three open naval bases adds 2. A siege of your last port pauses study. Administration increases output. Other subjects improve shipbuilding, training, trade, bombardment or supplies.

Completing a study unlocks one permanent naval doctrine. Fleet in Being speeds shipbuilding at bases. Commerce Raiding rewards naval victories with at most two surviving hulls. Maritime Supremacy rewards loaded, escorted deliveries. Expeditionary Warfare improves bombardment and outpost provisioning. Pirate Confederacy rewards surviving crews with more experience.

## Island specialization

Open **Improvements → Island specialization** to assign one role for 120 gold and 35 timber. Each choice has a cost in lost output or morale, shown before purchase. Reassign after eight turns. An occupied island retains its role.

Naval arsenals speed construction, military garrisons speed training and fortresses bolster batteries. Agricultural colonies, timber colonies and commercial ports emphasize one resource. Pirate havens exchange morale for gold and training. Administrative centers gain morale and income at the expense of shipbuilding.

## Islands and coastal defenses

New maps have roughly 130 islands across 4,480 hexes. The starting coves have matching opportunities. Farther out, random islands keep four, five or six hexes apart depending on map density. Ironwood forests produce 5 extra timber, fruit groves 12 extra stores and silver veins 14 extra gold per turn before efficiency. Barrier reefs add 8 shore damage and 12 battery strength. Older saves retain their existing islands and receive basic batteries at occupied ports.

| New shore | Advantage |
| --- | --- |
| Basalt spires | See two hexes farther from port |
| Mangrove delta | Gain 3 timber and 6 stores per turn before efficiency |
| Careening bay | Repair 6 additional hull per docked ship each turn |
| Salt flats | Gain 8 gold and 6 stores per turn before efficiency |

Open **Defenses** to develop three branches. Each tier counts toward port level. Outposts support tiers I and II. Bases support tier III.

| Branch | Benefit per tier |
| --- | --- |
| Coastal artillery | 6 more damage. Heavy mortars extend range to two hexes. |
| Harbor barriers | 10 more battery strength and 5 more crew needed to storm the shore |
| Signal corps | 1 more hex of sight and 3 more battery points recovered per turn |

An outpost starts at 22 strength and 8 damage. A naval base starts at 40 strength and 18 damage. Active batteries fire once at the nearest hostile fleet in range at turn end and can damage each ship down to one hull point. Landing under active guns takes another hit. A fleet too damaged to absorb that hit cannot start a siege.

Clear the adjacent defending ships, then approach within two hexes and select **Bombard coast**. A bombardment costs all remaining movement and one hex of supplies. The battery takes damage equal to fleet power. Batteries recover 4 strength per turn unless silenced. At zero strength, the guns stay silent through the following turn, then return at full strength. Land a second fleet immediately or move in next turn.

## Land sieges

Clear the defending ships from the harbor. Select a free scout or warship one hex from the island with a move left, open the island and choose **Begin land siege**. The landing costs 15 crew, plus 10 per fort level and 5 per harbor barrier level. The fleet stays alongside to feed the camp. You can follow the siege on either map or reopen it from the fleet card.

| Target | Advances to occupy | Stores per turn |
| --- | ---: | ---: |
| Outpost | 2 | 6 |
| Naval base | 3 | 10 |

Each fort level adds one advance. End the turn to advance once. After the first advance, **Storm the walls** commits 10 more crew for a second advance that turn. A second warship can bombard the battery while a supply ship replenishes the camp fleet. Withdrawing, losing the last supporting warship or running short of stores ends the siege. Committed crew do not return.

As defender, open the port and spend 25 local stores to **Raise barricade** once for one extra advance. Defeat the supporting fleet or have a friendly scout or warship alongside the island at turn end to lift the siege. Naval battles resolve before the landing party advances.

A siege suspends dock services, construction, recruitment and every convoy using the port at either end. Settlers keep producing and consuming stores. Gold and timber produced during the siege stay in the port. If relieved, the port pays its owner and trade can resume.

On occupation the new owner gets the entire remaining stock at the port and the withheld gold and timber. The rest of the defeated faction’s treasury stays with it. A captured port loses one fort level and starts with low morale. Its routes end, escorts are released and cargo at sea returns to the other friendly endpoint. The port counts toward victory only once occupied.

## Island economy

Click one of your ports to open its port screen. Overview and Analytics show population against housing, happiness, morale, efficiency and stores. Each figure is flagged when it needs attention.

- **Overview** lists the port's output per turn, current problems, docked fleets, dockside repairs, recruiting and the base upgrade.
- **Improvements** builds markets (gold and happiness), plantations (stores), sawmills (timber), drydocks (faster, cheaper repairs), taverns (happiness and cheaper recruits), forts (morale and capture resistance), cottages (housing) and lighthouses (sight). Each building can reach improvement level 1 at an outpost or 3 at a base. Each level costs more than the last.
- **Harbor** lets you inspect designs, stage ships, launch fleets and edit docked fleets.
- **Analytics** charts population, mood, production and stores turn by turn, with a data table. It also breaks down what raises or lowers happiness and morale, and how efficiency is calculated.

Settlers work the port and eat one store per 20 people. They also supply crew, so recruiting shrinks the population and briefly lowers happiness. Efficiency is workforce × mood × garrison. A port short of hands, an unhappy population or a garrison below 30 morale produces less. Overcrowding, empty storehouses, recent conquest and enemy sails nearby lower the mood. Docked ships regain 4 hull per turn, plus 8 for each drydock level. Each fort level adds 10 crew to the cost of capturing the port. Rivals see the port and fort levels but never your population, mood or history.

## Hall of Fame

The title screen keeps the last 24 completed campaigns in this browser, separately from playable saves. Compare wins, final fleet sizes, ports, delivered cargo and naval victories. The Hall of Fame remembers a distinguished crew from each campaign, including ships in recovery. Victories decide the honor, with ties settled by XP, rank and distance sailed. Reopening a recorded campaign does not add a duplicate. Select **Replay map** on a solo result to start a new game with the same seed and rules. Choose any faction or adjust the setup before sailing. Private matches omit the seed and practice battles are excluded.

## Battle simulator

Select **Battle simulator** on the title screen. Assemble one to five ships on each side, assign a flag captain and choose crew experience. Under **Conditions · Manual battles**, choose open water, coral shoals, mist banks, a tidal race or a random encounter. Set the wind direction or add fog across the entire battlefield. Choose manual, Fog Salvo or fast resolution. Practice runs locally and never occupies a save slot. After the report, play a rematch or return to the title screen.

## Battles

Click an enemy within reach while your ship has enough movement to sail alongside and spend one more point. **Engage** commits your movement. Fast resolution compares current hull and power with a penalty for empty holds. A weighted roll decides the winner. Both human captains must agree to resolve immediately. Either may choose manual combat or Fog Salvo before the 45-second deadline.

**Fog Salvo** puts your campaign ships on a private 8 × 8 chart. Shuffle the fleet or choose a ship, orientation and starting square. Reefs block deployment and fire. A damaged ship takes up fewer squares. Each hit reduces that ship’s remaining hull, and the last section disables it. Results carry back into the campaign.

The smaller fleet has fewer exposed squares, fires first and gets three search flares instead of two. Equal fleets give the attacker the first turn. Fire twice each turn, or three times while at least three ships survive. A flare spends one shot to count unhit sections in a 3 × 3 area. That count falls as you land hits. On phones, use **My fleet** to check incoming fire. In multiplayer the clock allows 60 seconds for deployment and 35 seconds per turn. The crew takes over missed orders. Solo play has no timer on the grid.

Manual combat is a real-time overhead fleet battle. Each side brings the surviving ships in its campaign fleet. Orders go to the server and can only control your own ships. A captain wins by disabling the opposition or retaining a greater percentage of its starting hull after 150 seconds. Repairs can restore this score up to 100%. Ties favor the defender. Winning ships keep their damage.

The first ship flies your flag and starts selected. Your other captains **Guard** it, intercepting nearby threats and returning to station. **Engage** lets a captain chase and switch targets independently. A direct course, pursuit or stop order takes the helm back for the selected ships. Captains leave ammunition, repairs and full sail to you. A pursuit order also releases hold fire.

Select one ship and choose **Take flag** to make it your flagship for this battle. The former flagship becomes a guard. If the flagship falls, its guards switch to Engage. Raise a new flag and give Guard orders to regroup.

The chart measures 1,920 × 1,120. Wind, approach and local conditions vary by encounter. Storms bring mist and nearby reefs make shoals more likely. A ship in mist loses 35% of its firing range. Shallows slow heavy ships more than scouts. Tidal arrows show the fastest heading. Sailing against them costs speed.

### Withdrawal and rescue

- **Withdraw** at the battle decision to concede before fighting. Your fleet keeps 80% of its current hull and half its stores. The opponent earns a fast victory. Withdrawing earns no XP.
- In a fast defeat each ship takes damage equal to 60% of maximum hull. In manual and Fog Salvo battles actual damage carries over. Ships still afloat on the losing side retreat, including at the time limit.
- A friendly port is required for withdrawal, retreat and rescue. Without one, defeated ships and disabled hulls are lost.
- On either side, ship’s boats can save half the fleet, rounded up, from among disabled vessels that began at 35% hull or higher. Each ship still afloat provides another tow. Adjacent friendly fleets add one each, or two if they include a supply ship. Tow gear on the fighting fleet and adjacent fleets adds its own bonus. Tows can save even critically damaged ships. Higher rank takes priority, followed by XP and maximum hull. Unsaved vessels are lost.
- Rescued ships return with 15% hull. Crews returning from combat gain 10 XP. Defeated fleets lose half their stores and end assignments. On the winning side, salvaged ships return as a separate group. Check **Your fleets** for return dates. After two turns each group takes a free berth at the nearest available friendly port, waiting if necessary. Names, crew records, officers and equipment stay with the hull.

| Control | Effect |
| --- | --- |
| Click a friendly ship or unit card | Select one ship |
| Drag a selection box or Shift-click | Select several ships |
| A or S | Select all or stop the group |
| Ctrl + 1–9, then 1–9 | Store and recall a group |
| G or E | Guard the flagship or engage independently |
| F or O | Find and select your flagship or fit the whole battle on screen |
| Click or tap open water | Sail in the chosen formation |
| Right-drag from a destination | Set the final heading for a broadside |
| Shift-right-click water | Queue up to 12 waypoints |
| Click or tap an enemy ship | Pursue, turn broadside and focus fire |
| Scroll or pinch, middle-drag or two-finger drag | Zoom and pan |
| Hold fire | Toggle automatic gunnery |
| Full sail | Brief speed boost with a 14-second cooldown |
| Chain shot | Toggle reduced hull damage in exchange for tearing sails and slowing turns |
| Repair | Restore rigging and up to 30 hull once per ship, or 55 with Carpenters |

Try sending two ships in column across the enemy’s stern and routing a scout around the opposite flank. Follow the wind arrow for speed and allow space to turn. The guns on each side reload independently. Select a ship and hover over an enemy to check range, firing angle and obstructions. Green arcs are ready, amber arcs are loading and friendly hulls block shots. Close the range for full damage. A stern rake deals twice the usual damage and a bow rake 1.4 times damage. Ships lead moving targets, so a timely course change can dodge a volley.

A fast win earns 75 gold, 15 supplies and 20 XP. A manual or Fog Salvo win earns 150 gold, 35 supplies and 40 XP. Additional faction bonuses apply. Every 20 XP adds one power up to a bonus of 12. Each ship still afloat on the winning side gains the full XP reward.

### Battle reports

After combat both captains can review the result, remaining hull, losses and victor’s rewards. Manual reports show individual ship damage, accuracy, times of disablement and a timeline of estimated win chance. Each second the server recalculates fast-resolution odds from surviving ships, remaining hull, power and supplies. Positioning and tactics can change the outcome. Hover the chart to inspect the estimate. A fast battle records its opening odds and outcome only.

The captain’s log keeps each participant’s five most recent reports. Reports do not pause multiplayer. If another battle is queued, the report button shows the time left to choose a battle mode.

## Design and tests

TypeScript shares the ship data, coordinates, movement rules and combat types across the browser and Node.js. Canvas 2D renders original illustrated sprites over textured water. The WebSocket server validates ownership, resolves orders and simulates manual battles at 20 steps per second. The game uses a fixed layout around each starting cove and randomizes the rest of the archipelago.

- `src/game/` is the shared simulation: world generation, orders, colonies, fleets, combat, diplomacy and weather. The server, the browser's solo mode and the tests all run it.
- `src/client/` is the browser game: rendering, screens, menus and audio. `src/server/` hosts rooms, saves and static files.
- `tests/` mirrors `src/`, with Playwright scenarios in `tests/e2e/`. `public/` holds the page, styles, images and music.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has the full folder map, the layer rules and where new code goes.
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) has the workflow, the quality checks, the size limits and the refactoring policy. `npm run check` runs every check except the browser suites.
- `npm test` compiles and runs the engine and WebSocket tests.
- Run `npx playwright install chromium` once, then `npm run test:browser` and `npm run test:audio` to run the browser scenarios. Alternatively set `BROWSER_PATH` to an installed Chromium executable.

This first playable version uses a 2D campaign map, overhead fleet battles and simple computer opponents. It is designed for a trusted group of friends. There is no public account service, matchmaking infrastructure or cross-device seat recovery.
