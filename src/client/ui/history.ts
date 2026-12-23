import type { Officer } from "../../game/fleet/captains.js";
import type { Kind } from "../../game/core/world.js";

// Keep historical material on the client, separate from campaign bonuses and saves.
type Reading = { label: string; url: string };
type Entry = { date: string; text: string; reading: Reading[] };
const greenwich = (id: number, label: string): Reading => ({
  label,
  url: "https://www.rmg.co.uk/collections/objects/rmgc-object-" + id,
});
const rates = {
  label: "Royal Navy ratings",
  url: "https://www.rmg.co.uk/stories/maritime-history/rated-navy-ships-17th-19th-centuries",
};
const rigs = {
  label: "Guide to sailing rigs",
  url: "https://www.nationalhistoricships.org.uk/sites/default/files/data/files/resources/801/Introduction-to-Rigging.pdf#page=22",
};

// Each entry follows the officer’s short service note in the register.
export const lives: Record<Officer, Entry> = {
  nelson: {
    date: "Cape St Vincent · 14 February 1797",
    text: "When part of the Spanish fleet threatened to slip away, Nelson took HMS Captain out of the British line to intercept it. His men took the 80-gun San Nicolás, then crossed straight from her deck onto San José. The British took that second ship into service under a different spelling, San Josef.",
    reading: [greenwich(11984, "The boarding of San José")],
  },
  cook: {
    date: "The Endeavour survey · 1769–70",
    text: "Look closely at Cook’s chart and you can see how easily a sailor could mistake a coastline. He drew Banks Peninsula as an island and left open the possibility that Stewart Island joined the South Island. On shore, the expedition relied on Tupaia, a Polynesian navigator who could interpret between Māori and the crew.",
    reading: [
      {
        label: "Cook’s chart",
        url: "https://teara.govt.nz/en/zoomify/10773/cooks-map-of-new-zealand",
      },
      {
        label: "Tupaia’s role",
        url: "https://teara.govt.nz/en/cultural-go-betweens/print",
      },
    ],
  },
  pellew: {
    date: "The Dutton rescue · 26 January 1796",
    text: "Dutton was carrying roughly 600 people, many of them soldiers bound for the West Indies. Waves made the short distance to shore deadly. The rescuers rigged a breeches buoy, a seat that could travel along a rope above the water. With that makeshift ferry they brought all but four people to safety.",
    reading: [greenwich(148386, "The wreck of Dutton")],
  },
  cochrane: {
    date: "Off Barcelona · 6 May 1801",
    text: "The bigger ship had another advantage. El Gamo carried nearly six times as many men as Speedy. Cochrane brought his little brig-sloop alongside and sent his sailors over the side to board. A print at Greenwich shows the crews fighting on the quarterdeck, with shot holes still visible in the sails.",
    reading: [greenwich(147935, "Speedy and El Gamo")],
  },
  collingwood: {
    date: "Cape Trafalgar · 21 October 1805",
    text: "The leeward column was the one farther downwind. Royal Sovereign reached the enemy first, putting Collingwood into action ahead of the rest of his column. He and Nelson had served together since the American Revolutionary War. After Nelson’s death, Collingwood succeeded his old friend in command of the Mediterranean fleet. He never saw England again.",
    reading: [greenwich(14099, "Collingwood’s service")],
  },
  bligh: {
    date: "South Pacific to Timor · 1789",
    text: "Years before the mutiny, Bligh had made charts aboard Resolution on James Cook’s third voyage. Now he had to navigate without a chart. The mutineers had put him and eighteen companions into an open boat with scant provisions. On the way to Timor, Bligh even charted stretches of the Australian coast.",
    reading: [
      {
        label: "Bligh’s voyages",
        url: "https://portrait.gov.au/people/william-bligh-1754",
      },
    ],
  },
};

type ShipEntry = Entry & {
  // Tactical examples for the campaign, in the same order as world.factions.
  flags: [string, string, string, string];
};
export const vessels: Record<Kind, ShipEntry> = {
  scout: {
    date: "Coastal sailing · 18th century",
    text: "Look for the single mast and the mainsail running along the length of the boat. Traders often sailed sloops between nearby ports, though some crossed oceans. One reason we know the shape of an American sloop from the early 1740s is that the Royal Navy bought one. Its shipwrights measured the Chesapeake-built Mediator and drew her hull.",
    reading: [
      {
        label: "The sloop Mediator",
        url: "https://www.colonialsociety.org/node/1977",
      },
      {
        label: "Sloops and coastal trade",
        url: "https://www.npshistory.com/publications/sama/derby-vessels.pdf#page=21",
      },
    ],
    flags: [
      "Send a sloop ahead of the raiding fleet. A lookout who finds an isolated prize can earn the Corsairs more gold than another gun in the line.",
      "Scout beyond your squadron’s line of sight. A picket on the far side of an island can spot the approach your heavy ships cannot see.",
      "Race to unclaimed islands with the sloop and establish a base. Every new timber harvest helps pay for the hulls that follow.",
      "Send the scout down a proposed trade route first. A merchant with a full hold is an expensive way to find a hostile patrol.",
    ],
  },
  brig: {
    date: "The Atlantic rig · 18th century",
    text: "Look at the forward mast of a brigantine. Its square sails hang from spars that run across the ship. The large sail on the after mast runs fore and aft, along the hull. A brig carries square sails on both masts. Sailors used these names differently over time, so historians studying an old ship look for drawings as well as the name in the register.",
    reading: [
      rigs,
      {
        label: "The changing brigantine",
        url: "https://www.tandfonline.com/doi/full/10.1080/00253359.2022.2117456",
      },
    ],
    flags: [
      "Let a faster sloop find a target, then send the brigantine in across its stern. The extra victory gold rewards a captain who can end the chase quickly.",
      "Use the warship discount to keep a second brigantine on patrol while the first repairs. One ship can watch the channel while the other makes port.",
      "Stage a brigantine at a new timber base. Its first job is to keep the approaches clear while the yard prepares a larger ship.",
      "Pair a brigantine with a merchant on a contested run. The convoy sacrifices speed, but the escort can turn to face a raider while the merchant keeps clear.",
    ],
  },
  frigate: {
    date: "Fleet signals · 1757",
    text: "A frigate could fight a battle without firing a shot. An admiral sent orders by flag, but a distant captain might have a wall of sails between him and the flagship. A frigate stationed where both could see her hoisted the same signal. These fast ships also hunted privateers on their own. Their main battery occupied one deck, leaving a lighter ship to move between assignments.",
    reading: [greenwich(66457, "A 32-gun frigate"), rates],
    flags: [
      "Take the frigate beyond the protection of the home port. Choose isolated opponents and leave enough stores for a second chase or a safe return.",
      "Station a frigate ahead of the battle line. Once the enemy closes, order it to Guard so it can intercept a flanking ship near the flagship.",
      "Use a frigate to cover the crossing between old and new bases. Keep a reserve of timber at the forward yard for the next escort.",
      "Hunt the raider that keeps interrupting a profitable trade route. A free-ranging frigate can pursue while the convoy continues to its next delivery.",
    ],
  },
  line: {
    date: "The line of battle · late 18th century",
    text: "Picture a column of ships following one another’s wakes. Each has a clear field of fire to the side, where most of its guns point. Holding a place in that line meant taking the enemy’s broadsides in return. Britain relied heavily on two-deckers with 74 guns and about 650 men apiece. The largest three-deckers could carry more than 100 guns and often flew an admiral’s flag.",
    reading: [rates, greenwich(11984, "A 74 in action")],
    flags: [
      "Draw the enemy toward your broadside with a light raiding party. Keep a friendly port within reach. Even several prizes cannot replace a veteran crew.",
      "Build the squadron around this flagship. The warship discount can help fund escorts to guard the stern while the heavy guns face the enemy.",
      "Bring the timber of several bases together for a single capital ship. Keep a supply ship near its route. Timber alone cannot feed a battle fleet.",
      "Send the heavy ship to secure a busy strait. Merchants can keep their speed on separate routes while the flagship holds the crossing.",
    ],
  },
  supply: {
    date: "The voyage of Guardian · 1789",
    text: "A supply ship was defined by the job she did. Guardian had once carried 44 guns on two decks. In 1789 she sailed with stores for the British colony at Port Jackson, now Sydney. She struck an iceberg in the South Atlantic. Lieutenant Edward Riou and the crew who stayed aboard got her back to the Cape. They lost the ship, but most of the cargo eventually reached Australia.",
    reading: [
      greenwich(139626, "Guardian under sail"),
      greenwich(6059, "A ship’s biscuit"),
    ],
    flags: [
      "Keep a supply ship one hex behind a raiding force. The captains can take on stores away from port before deciding whether to chase a second prize.",
      "Plan a rendezvous before the battle squadron runs short. A supply ship alongside the fighting fleet can also help tow disabled ships home.",
      "Use a supply ship to bridge the gap to a distant outpost. It can keep a patrol on station until a reliable supply route is in place.",
      "Position supplies near the long leg of a trade route. Keeping the escorts fed gives the merchants a better chance of making repeated deliveries.",
    ],
  },
  trade: {
    date: "The Dutch East Indiamen · 17th century",
    text: "The guns on a merchant ship could be there to protect the cargo. Dutch East Indiamen carried cannon against pirates, yet their builders also gave them a broad beam, the width across the hull, to carry goods on long voyages. Prins Willem, built in 1649 for the Dutch East India Company, is one example. A lookout who spotted gunports still had to work out what kind of ship was coming over the horizon.",
    reading: [greenwich(40269, "Prins Willem and the Indies trade")],
    flags: [
      "Put a merchant on a short route near Blackwater Cove. Deliveries bring in money even when the raiding fleet is in dock and prize money has dried up.",
      "Use a merchant to fund the next patrol. A discounted warship still needs crew, and a steady run can help pay for them.",
      "Choose a route that brings gold to a timber-rich navy. A stockpile of wood is little use if the shipyard cannot afford to launch the next hull.",
      "Look for a short, safe crossing. The Company earns extra gold on every delivery, so the number of completed trips matters as much as the cargo aboard.",
    ],
  },
};
