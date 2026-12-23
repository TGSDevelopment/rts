import { exercise } from "../../game/combat/exercise.js";
import { shipHistory, captainHistory } from "../ui/widgets/logbook.js";
import { stats, specs, type Kind } from "../../game/core/world.js";
import { roster, officers } from "../../game/fleet/captains.js";

// Use the actual practice fleets so XP and flagship bonuses match the battle.
export function refreshExercise(form: HTMLFormElement) {
  const setup = Object.fromEntries(new FormData(form));
  const { ships } = exercise(setup);
  for (const marker of form.querySelectorAll<HTMLElement>("[data-reading]")) {
    const field = marker.dataset.reading!;
    const id = setup[field];
    if (typeof id !== "string") continue;
    const captain = roster.find((k) => k === id);
    marker.innerHTML = captain
      ? captainHistory(captain)
      : Object.hasOwn(specs, id)
        ? shipHistory(id as Kind, Number(marker.dataset.squadron))
        : "";
  }
  const summary = form.querySelector<HTMLElement>(".matchup")!;
  summary.innerHTML = ships
    .map((ship, i) => {
      const n = ship.members.length,
        { hp, power } = stats(ship);
      const captain = ship.members[0].captain;
      form.querySelectorAll(".officerEffect")[i].textContent = captain
        ? officers[captain].effect
        : "";
      return `<div><small>${i ? "Red · Rival" : "Blue · You"}</small>
      <strong>${n} ${n === 1 ? "ship" : "ships"}</strong>
      <span>${hp} hull · ${power} power</span></div>`;
    })
    .join("");
}
export function exerciseMenu(form: Record<string, string>) {
  const select = (
    key: string,
    label: string,
    values: string[][],
    fallback: string,
    side?: number,
  ) => {
    const control = `<label>${label}<select name="${key}">${values.map(([k, text]) => `<option value="${k}" ${(form[key] ?? fallback) === k ? "selected" : ""}>${text}</option>`).join("")}</select></label>`;
    return side !== undefined
      ? `<div class="drillChoice">${control}<span data-reading="${key}" data-squadron="${side}"></span></div>`
      : control;
  };
  const designs = Object.entries(specs).map(([k, s]) => [k, s.name]);
  const group = (
    side: number,
  ) => `<details class="campaignOptions squadron" ${side === 0 || matchMedia("(min-width: 960px)").matches ? "open" : ""}><summary>${side === 0 ? "Blue squadron · You" : "Red squadron · Computer"}</summary>
 ${Array.from({ length: 5 }, (_, j) => select("hull" + side + j, j ? "Ship " + (j + 1) : "Flagship", j ? [["", "Empty"], ...designs] : designs, !j ? (side ? "frigate" : "brig") : j === 1 ? (side ? "scout" : "brig") : "", side)).join("")}
 ${select("officer" + side, "Flag captain", [["", "Unassigned"], ...roster.map((k) => [k, officers[k].name])], "", side)}<p class="officerEffect"></p>
 ${select(
   "experience" + side,
   "Crew experience",
   ["0", "60", "120", "240"].map((v) => [v, v + " XP"]),
   "0",
 )}</details>`;
  return `<h2>Battle simulator</h2><p>Assemble two squadrons, then choose manual, Fog Salvo or fast resolution. Practice never alters a campaign.</p>
 <form data-submit="exercise"><div class="matchup" aria-live="polite"></div><div class="drillSides">${group(0)}${group(1)}</div>
 <details class="campaignOptions"><summary>Conditions · Manual battles</summary>
 ${select(
   "wind",
   "Wind toward",
   [
     ["random", "Random"],
     ["0", "East"],
     ["90", "South"],
     ["180", "West"],
     ["270", "North"],
   ],
   "random",
 )}
 ${select(
   "visibility",
   "Visibility",
   [
     ["clear", "Clear"],
     ["fog", "Fog · −35% range"],
   ],
   "clear",
 )}
 ${select(
   "waters",
   "Waters",
   [
     ["random", "Uncharted"],
     ["open", "Open sea"],
     ["shoal", "Coral shoals"],
     ["mist", "Mist banks"],
     ["current", "Tidal race"],
   ],
   "random",
 )}</details>
 <button type="submit" class="gold wide">Battle stations</button></form>`;
}
