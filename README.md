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

Every push to `main` runs the tests and redeploys the site through `.github/workflows/pages.yml`. Run `npm run pages` to build the same static site into `site/`.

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
| M | Switch between the paper chart and animated sea |
| L | Toggle the quartermaster’s ledger |
| O | Fit your holdings in view. Click a label to return to a fleet or port |
| N | Select the next mobile fleet |
| F | Open the fleet list |

The ledger shows movement, hull condition, remaining stores, endurance in hexes, port income, commercial cargo, gold per delivery and escort status. A warning flags visible enemies within three hexes of a planned lane. The trade-lane button hides or restores dashed routes and escort links. Routes are projections across known geography. A convoy may detour around traffic or uncharted land.

### Fog of war

- Scouts see five hexes, naval bases four, all other fleets and outposts three. Lighthouses add one hex per improvement level. Your fleets and ports share sight. Move in short legs to scout beyond the visible area without ending the turn.
- Hatched parchment or dark water indicates unexplored territory. Visited islands remain on your chart. Faded marks show the last known owner and turn, with no live updates until you return. Enemy fleets disappear immediately outside sight.
- Each seat receives a filtered world, private journal and battle reports. Total port counts remain public for the victory race. The host still has the full simulation and saves, so use a trusted host. Older saves begin with the current sight of their fleets and ports.

## First voyage

- The starting fleet is selected. Click a dotted hex to sail. Drag to pan, scroll to zoom and click the compass map to jump. The toolbar opens fleets, ports, routes and the log. **F** opens the fleet.
- For Blackwake, select **Windrunner** below the flagship, move to the water just left of **Palm Key**, then click the island. An outpost requires one movement point, 120 gold, 35 timber and 10 crew. Click a friendly port to recruit, build ships or upgrade. To capture an enemy port, clear its adjacent defenders and bring 15 crew plus 10 for each fort level.
- **Golden Gull** begins next to your cove. Select it, choose **Set trade route**, then pick your new port. Ships shuttle supplies between friendly ports up to 32 hexes apart. Deliveries earn gold. The dashed line shows the planned lane. Ships detour around traffic. Select a neighboring scout, brig or frigate to escort an active merchant. The escort takes incoming attacks first.
- **Providence** is a supply fleet. Bring it alongside a low ship and select **Supply**. The supplier keeps 10 units in reserve. Adjacent friendly ports replenish ships between turns from local stocks. The supply counter in the header totals the stocks of all your ports.

## Fleet command

Each token represents one to five ships. Starting flagships and raiding squadrons have two brigantines and a scout. Open **Fleet details** to inspect individual hulls. To try the editor immediately, select Golden Gull at the cove or sail The Black Viper two spaces west. Select **Edit fleet**. You can also open the port and choose any docked fleet.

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
| Ship of the line | 4 | 8 | 10 | 85 | 52 |
| Supply ship | 6 | 2 | 85 | 18 | 10 |
| Merchant | 6 | 2 | 40 | 16 | 12 |

## Harbor and port levels

The number on each port shows its development level. Each improvement level counts once, including upgrades already present in a saved game. Upgrading to a base keeps your improvements and grants at least level 3.

| Level | Requirement | Additional designs |
| --- | --- | --- |
| 1 | Establish an outpost | Scout sloop, merchant, supply ship |
| 2 | Build two outpost improvements | Brigantine |
| 3 | Build a naval base | Frigate |
| 4 | Reach four total improvement levels at a base | Ship of the line |

Select **Harbor** to inspect each design’s profile, upper deck and starting stats. The illustrations show the layout schematically. The ship fires a single broadside per reload, with damage based on its power and angle of attack. Deck gun symbols show positions and do not fire separately.

Use **Launch ship** to build the selected hull immediately. To build a mixed fleet, choose **Stage ship** for each hull. Select a filled slot to remove it. The launch strip shows the combined cost, hull, power, speed and full range. **Launch fleet** spends the resources once and deploys the staged ships together in one free berth. Switching port tabs keeps the draft. Closing the port discards it without spending anything.

## Island economy

Click one of your ports to open its port screen. Overview and Analytics show population against housing, happiness, morale, efficiency and stores. Each figure is flagged when it needs attention.

- **Overview** lists the port's output per turn, current problems, docked fleets, dockside repairs, recruiting and the base upgrade.
- **Improvements** builds markets (gold and happiness), plantations (stores), sawmills (timber), drydocks (faster, cheaper repairs), taverns (happiness and cheaper recruits), forts (morale and capture resistance), cottages (housing) and lighthouses (sight). Each building can reach improvement level 1 at an outpost or 3 at a base. Each level costs more than the last.
- **Harbor** lets you inspect designs, stage ships, launch fleets and edit docked fleets.
- **Analytics** charts population, mood, production and stores turn by turn, with a data table. It also breaks down what raises or lowers happiness and morale, and how efficiency is calculated.

Settlers work the port and eat one store per 20 people. They also supply crew, so recruiting shrinks the population and briefly lowers happiness. Efficiency is workforce × mood × garrison. A port short of hands, an unhappy population or a garrison below 30 morale produces less. Overcrowding, empty storehouses, recent conquest and enemy sails nearby lower the mood. Docked ships regain 4 hull per turn, plus 8 for each drydock level. Each fort level adds 10 crew to the cost of capturing the port. Rivals see the port and fort levels but never your population, mood or history.

## Battles

Click an enemy within reach while your ship has enough movement to sail alongside and spend one more point. **Engage** commits your movement. Fast resolution compares current hull and power with a penalty for empty holds. A weighted roll decides the winner. Both human captains must agree to resolve immediately. Either may choose manual combat before the 45-second deadline.

Manual combat is a real-time overhead fleet battle. Each side brings the surviving ships in its campaign fleet. Orders go to the server and can only control your own ships. A captain wins by sinking the opposition or having more total hull points after 150 seconds. Ties favor the defender. The defeated fleet is lost, including remaining ships if time expires. Surviving ships keep their damage.

| Control | Effect |
| --- | --- |
| Click a friendly ship or unit card | Select one ship |
| Drag a selection box or Shift-click | Select several ships |
| A or S | Select all or stop the group |
| Ctrl + 1–9, then 1–9 | Store and recall a group |
| Right-click open water | Sail in the chosen formation |
| Right-drag from a destination | Set the final heading for a broadside |
| Shift-right-click water | Queue up to 12 waypoints |
| Right-click an enemy ship | Pursue, turn broadside and focus fire |
| Scroll, middle-drag | Zoom and pan |
| Hold fire | Toggle automatic gunnery |
| Full sail | Brief speed boost with a 14-second cooldown |
| Repair | Restore up to 30 hull once per ship |

Try sending two ships in column across the enemy’s stern and routing a scout around the opposite flank. The arcs along each side show where guns can fire. A stern rake deals 1.8 times damage and a bow rake 1.4 times damage. Ships lead moving targets, so a timely course change can dodge a volley.

A fast win earns 75 gold, 15 supplies and 20 XP. A manual win earns 150 gold, 35 supplies and 40 XP. Additional faction bonuses apply. Every 20 XP adds one power up to a bonus of 12. Each surviving hull gains the XP reward.

## Design and tests

TypeScript shares the ship data, coordinates, movement rules and combat types across the browser and Node.js. Canvas 2D renders original illustrated sprites over textured water. The WebSocket server validates ownership, resolves orders and simulates manual battles at 20 steps per second. The game uses a fixed layout around each starting cove and randomizes the rest of the archipelago.

- `src/world.ts` contains factions, fleet data, map generation and hex navigation.
- `src/engine.ts` implements campaign orders, trading, AI and battle outcomes.
- `src/harbor.ts` renders the catalog, ship plans and staging controls. `src/resources.ts` supplies the inventory icons.
- `src/colony.ts` simulates island population, mood, production, improvements and dockside repair. The server and browser share it, so the port screen always matches the turn result. `src/charts.ts` draws the port analytics.
- `src/tactics.ts` simulates individual ships, turning, formations and gunnery. `src/helm.ts` manages selection and the tactical camera.
- `src/server.ts` hosts rooms, static assets and saves. `src/sight.ts` maintains exploration and filters updates. `src/table.ts` renders the chart symbols and ledger.
- `src/client.ts`, `src/map.ts` and `src/ui.ts` implement the browser game.
- `ART.md` records original artwork prompts and paths.
- `npm test` compiles and runs engine and WebSocket tests.
- Run `npx playwright install chromium` once, then `npm run test:browser` to run the browser scenarios. Alternatively set `BROWSER_PATH` to an installed Chromium executable.

This first playable version uses a 2D campaign map, overhead fleet battles and simple computer opponents. It is designed for a trusted group of friends. There is no public account service, matchmaking infrastructure or cross-device seat recovery.
