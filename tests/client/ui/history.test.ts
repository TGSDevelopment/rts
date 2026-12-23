import { test } from "node:test";
import assert from "node:assert/strict";
import { factions, specs } from "../../../src/game/core/world.js";
import { roster } from "../../../src/game/fleet/captains.js";
import { lives, vessels } from "../../../src/client/ui/history.js";
import { designs } from "../../../src/game/islands/colony.js";
import {
  captainHistory,
  shipHistory,
} from "../../../src/client/ui/widgets/logbook.js";

test("every officer and hull has a dated, sourced history page", () => {
  assert.deepEqual(Object.keys(lives).sort(), [...roster].sort());
  assert.deepEqual(Object.keys(vessels).sort(), Object.keys(specs).sort());
  for (const page of [...Object.values(lives), ...Object.values(vessels)]) {
    assert.ok(page.date && page.text && page.reading.length);
    for (const link of page.reading) {
      assert.ok(link.label);
      assert.equal(new URL(link.url).protocol, "https:");
    }
  }
  for (const id of roster) assert.match(captainHistory(id), /type="button"/);
});

test("each navy has its own tactical reading for every hull", () => {
  const notes = new Set<string>();
  for (const kind of designs) {
    assert.equal(vessels[kind].flags.length, factions.length);
    for (const [i, flag] of factions.entries()) {
      const button = shipHistory(kind, i);
      assert.ok(
        button.includes(flag.name) && button.includes(specs[kind].name),
      );
      const note = vessels[kind].flags[i];
      assert.ok(note && !notes.has(note));
      notes.add(note);
    }
  }
});
