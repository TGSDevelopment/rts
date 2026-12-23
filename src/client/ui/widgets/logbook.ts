import { factions, specs, type Kind } from "../../../game/core/world.js";
import {
  officers,
  roster,
  type Officer,
} from "../../../game/fleet/captains.js";
import { designs } from "../../../game/islands/colony.js";
import { lives, vessels } from "../history.js";

// The engraved plates are six separate drawings in a 3 × 2 sheet.
export function miniature(k: Kind) {
  const n = designs.indexOf(k);
  return `<span class="profile" style="background-position:${(n % 3) * 50}% ${n < 3 ? 0 : 100}%" aria-hidden="true"></span>`;
}

function marker(key: string, label: string, flag?: number) {
  return `<button type="button" class="historyMark" data-history="${key}" ${flag === undefined ? "" : `data-flag="${flag}"`} title="${label}" aria-label="${label}" aria-haspopup="dialog">!</button>`;
}
export const shipHistory = (kind: Kind, flag: number) =>
  marker(
    kind,
    "Ship history · " + specs[kind].name + " · " + factions[flag].name,
    flag,
  );
export const captainHistory = (id: Officer) =>
  marker(id, "Captain history · " + officers[id].name);
export const navyHistory = (flag: number) =>
  marker(designs[0], "Browse ships · " + factions[flag].name, flag);

function sources(entry: (typeof lives)[Officer]) {
  const links = entry.reading.map(
    (r) =>
      `<a href="${r.url}" target="_blank" rel="noopener noreferrer">${r.label} ↗</a>`,
  );
  return `<div class="references"><b>Further reading</b>${links.join(" ")}</div>`;
}

function biography(id: Officer) {
  const officer = officers[id],
    entry = lives[id];
  return `<h2 id="historyTitle">${officer.name}</h2>
    <em>${entry.date}</em>
    <p>${officer.note}</p><p>${entry.text}</p>
    <section><b>In Blackwake · ${officer.specialty}</b><p>${officer.effect}</p></section>
    ${sources(entry)}`;
}
function ship(kind: Kind, flag: number) {
  const entry = vessels[kind];
  return `${miniature(kind)}<h2 id="historyTitle">${specs[kind].name}</h2>
    <em>${entry.date}</em>
    <p>${entry.text}</p>
    <section><label>In Blackwake
    <select aria-label="Compare faction tactics">${factions.map((f, i) => `<option value="${i}" ${i === flag ? "selected" : ""}>${f.name}</option>`).join("")}</select></label>
    <p aria-live="polite">${entry.flags[flag]}</p></section>
    ${sources(entry)}`;
}

function openBook(key: string, flag: number) {
  const captains = Object.hasOwn(lives, key);
  const list = captains ? roster : designs;
  let page = list.findIndex((id) => id === key);
  if (page < 0 || !factions[flag]) return;
  const dialog = document.createElement("dialog");
  dialog.className = "logbook";
  dialog.setAttribute("aria-labelledby", "historyTitle");
  dialog.innerHTML = `<header><b>${captains ? "Royal Navy · Captains" : "Ships of the age of sail"}</b>
    <button type="button" aria-label="Close history" autofocus>×</button></header>
    <div class="leaf" aria-live="polite"></div>
    <footer><button type="button" data-turn="-1">‹ Previous</button><span></span><button type="button" data-turn="1">Next ›</button></footer>`;
  const leaf = dialog.querySelector<HTMLElement>(".leaf")!;
  function show() {
    leaf.innerHTML = captains
      ? biography(roster[page])
      : ship(designs[page], flag);
    dialog.querySelector("footer span")!.textContent =
      page + 1 + " / " + list.length;
    leaf.scrollTop = 0;
  }
  dialog
    .querySelector("header button")!
    .addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    if (target === dialog) dialog.close();
    if (!target.dataset.turn) return;
    page = (page + Number(target.dataset.turn) + list.length) % list.length;
    show();
  });
  dialog.addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLSelectElement)) return;
    flag = Number(event.target.value);
    leaf.querySelector("section p")!.textContent =
      vessels[designs[page]].flags[flag];
  });
  // Let the native dialog handle Tab and Escape without sending game shortcuts.
  dialog.addEventListener("keydown", (e) => e.stopPropagation());
  dialog.addEventListener("close", () => dialog.remove());
  show();
  document.body.append(dialog);
  dialog.showModal();
}
export function initLogbook() {
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const mark = event.target.closest<HTMLButtonElement>(
      "button[data-history]",
    );
    if (mark?.dataset.history)
      openBook(mark.dataset.history, Number(mark.dataset.flag ?? 0));
  });
}
