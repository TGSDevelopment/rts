import { test } from "node:test";
import assert from "node:assert/strict";
import { area, entries, harbor, layout, latest, when } from "../src/roadmap.js";

test("roadmap entries are complete and in voyage order", () => {
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  let last = "";
  for (const e of entries) {
    assert.ok(e.title && e.summary, e.id + " needs a title and summary");
    assert.ok(
      /^[a-z0-9-]+$/.test(e.id),
      e.id + " ids are lowercase words and hyphens",
    );
    if (e.status === "unearthed") {
      assert.match(
        e.date ?? "",
        /^\d{4}-\d{2}-\d{2}$/,
        e.id + " needs its ship date",
      );
      assert.ok(!Number.isNaN(Date.parse(e.date!)), e.id);
      assert.ok(e.date! >= last, e.id + " is out of order");
      last = e.date!;
    } else
      assert.equal(
        e.date,
        undefined,
        e.id + " has no ship date until unearthed",
      );
  }
  assert.equal(entries[harbor()].status, "unearthed");
  assert.equal(latest(), entries[harbor()]);
  assert.equal(when({ ...entries[0], date: "2026-12-21" }), "21 Dec 2026");
  assert.equal(
    when({ ...entries[0], status: "buried", date: undefined, when: undefined }),
    "Planned",
  );
});

test("dig sites stay on the parchment and apart for any number of entries", () => {
  for (let n = 1; n <= 24; n++) {
    const { sites, radius, span } = layout(n);
    assert.equal(sites.length, n);
    assert.ok(radius >= 30 && span > 6, "room for islands and labels at " + n);
    for (const p of sites) {
      assert.ok(p.x >= area.left - 30 && p.x <= area.right + 30, "x at " + n);
      assert.ok(p.y >= area.top - 140 && p.y <= area.bottom + 30, "y at " + n);
    }
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const d = Math.hypot(sites[i].x - sites[j].x, sites[i].y - sites[j].y);
        assert.ok(d > radius * 1.8, `sites ${i} and ${j} overlap at ${n}`);
      }
  }
});
