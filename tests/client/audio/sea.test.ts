import { test } from "node:test";
import assert from "node:assert/strict";
import { beachMix } from "../../../src/client/audio/sea.js";

test("surf follows both chart zoom and distance to a charted island", () => {
  assert.equal(beachMix(0.85, 0), 0);
  assert.equal(beachMix(1.85, Infinity), 0);
  assert.equal(beachMix(1.85, 260), 0);
  assert.equal(beachMix(1.6, 60), 1);
  assert.ok(beachMix(1.2, 0) > 0);
  assert.ok(beachMix(1.2, 0) < beachMix(1.5, 0));
  assert.equal(beachMix(1.85, 160), 0.5);
});
