import {
  create,
  type Kind,
  launch,
  specs,
  cell,
  LIMIT,
} from "../core/world.js";
import { type Officer, officers } from "../fleet/captains.js";

function waters(k: unknown) {
  return k === "open" || k === "current" || k === "shoal" || k === "mist"
    ? k
    : undefined;
}
// An isolated two-fleet game exercises the same duel engine as a campaign.
export function exercise(setup: Record<string, unknown>, seed = 9) {
  const g = create(seed, [0]);
  g.ships = [];
  g.ports = [];
  g.next = 1;
  for (const side of [0, 1]) {
    const list: Kind[] = [];
    for (let j = 0; j < LIMIT; j++) {
      const k = setup["hull" + side + j];
      if (typeof k === "string" && Object.hasOwn(specs, k))
        list.push(k as Kind);
    }
    const s = launch(
      g,
      side,
      cell(39 + side, 28),
      list[0] ?? "brig",
      side ? "Red Squadron" : "Blue Squadron",
      list.slice(1),
    );
    const officer = setup["officer" + side];
    if (typeof officer === "string" && Object.hasOwn(officers, officer))
      s.members[0].captain = officer as Officer;
    const xp = Number(setup["experience" + side]);
    if ([60, 120, 240].includes(xp)) for (const h of s.members) h.xp = xp;
  }
  const wind = Number(setup.wind);
  g.practice = {
    wind: [0, 90, 180, 270].includes(wind) ? (wind * Math.PI) / 180 : undefined,
    fog: setup.visibility === "fog",
    waters: waters(setup.waters),
  };
  g.duel = { ids: g.ships.map((s) => s.id), deadline: 0, fast: [] };
  return g;
}
