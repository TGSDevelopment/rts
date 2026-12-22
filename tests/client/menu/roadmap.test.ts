import { test } from "node:test";
import assert from "node:assert/strict";
import {
  archive,
  entries,
  latest,
  signature,
  when,
} from "../../../src/client/menu/roadmap.js";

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
  assert.equal(
    latest(),
    entries.filter((e) => e.status === "unearthed").at(-1),
  );
  assert.equal(when({ ...entries[0], date: "2026-12-21" }), "21 Dec 2026");
  assert.equal(
    when({ ...entries[0], status: "buried", date: undefined, when: undefined }),
    "Planned",
  );
});

test("archive groups plans and puts the most recent release first", () => {
  assert.equal(new Set(archive()).size, entries.length);
  assert.equal(archive("unearthed")[0], latest());
  assert.deepEqual(
    archive("buried"),
    entries.filter((e) => e.status === "buried"),
  );
  assert.ok(
    archive("all", "  GuNS OFF the Narrows ").some(
      (e) => e.id === "soundtrack",
    ),
  );
  assert.deepEqual(archive("buried", "Guns off the Narrows"), []);
  assert.notEqual(
    signature(latest()),
    signature({ ...latest(), status: "buried" }),
  );
});
