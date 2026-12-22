import { specs } from "./world.js";
import { roster, officers } from "./captains.js";

export function exerciseMenu(form: Record<string, string>) {
  const select = (
    key: string,
    label: string,
    values: string[][],
    fallback: string,
  ) =>
    `<label>${label}<select name="${key}">${values.map(([k, text]) => `<option value="${k}" ${(form[key] ?? fallback) === k ? "selected" : ""}>${text}</option>`).join("")}</select></label>`;
  const designs = Object.entries(specs).map(([k, s]) => [k, s.name]);
  const group = (
    side: number,
  ) => `<details class="campaignOptions" ${side === 0 ? "open" : ""}><summary>${side === 0 ? "Blue squadron · You" : "Red squadron · Computer"}</summary>
 ${Array.from({ length: 5 }, (_, j) => select("hull" + side + j, j ? "Ship " + (j + 1) : "Flagship", j ? [["", "Empty"], ...designs] : designs, !j ? (side ? "frigate" : "brig") : j === 1 ? (side ? "scout" : "brig") : "")).join("")}
 ${select("officer" + side, "Flag captain", [["", "Unassigned"], ...roster.map((k) => [k, officers[k].name])], "")}
 ${select(
   "experience" + side,
   "Crew experience",
   ["0", "60", "120", "240"].map((v) => [v, v + " XP"]),
   "0",
 )}</details>`;
  return `<h2>Battle simulator</h2><p>Assemble two squadrons, then choose manual, Fog Salvo or fast resolution. Practice never alters a campaign.</p>
 <form data-submit="exercise">${group(0)}${group(1)}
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
 )}</details>
 <button class="gold wide">Battle stations</button></form>`;
}
