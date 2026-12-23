import { test } from "node:test";
import assert from "node:assert/strict";
import { frameClock } from "../../../src/client/render/gunnery.js";

test("cannon animation advances between snapshots without rewinding or extrapolating through a stall", () => {
  const age = frameClock();
  assert.equal(age(150, 0), 0);
  assert.equal(age(150, 0.08), 0.08);
  assert.ok(Math.abs(age(149.95, 0.09) - 0.03) < 1e-9);
  assert.equal(age(149.95, 3), 0.1);
  assert.equal(age(149.7, 3.01), 0);
  assert.equal(age(150, 4), 0);
});
