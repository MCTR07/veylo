import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const text = readFileSync("REQUIREMENTS.md", "utf8");
const cells = text
  .split("\n")
  .filter((x) => x.startsWith("|"))
  .map((s) =>
    s
      .slice(1, -1)
      .split("|")
      .map((x) => x.trim()),
  );
const rows = cells.filter((c) => /^L\d{4}(?:\.\d+)?$/.test(c[0]));
const states = [
  "PENDING",
  "PARTIAL",
  "CONFIG",
  "BLOCKED",
  "AWAITING",
  "VERIFIED",
  "DEFERRED",
  "NOT APPLICABLE",
];
test("register line IDs, exact widths, totals and exclusions stay in sync", () => {
  assert.equal(new Set(rows.map((r) => r[0])).size, rows.length);
  assert.ok(
    rows.length >= 990,
    "Missing contract lines. Preserve IDs when adding new requirements.",
  );
  const widths = [
    320, 360, 375, 390, 393, 412, 414, 430, 480, 540, 600, 768, 820, 912, 1024,
    1280, 1366, 1440, 1536, 1600, 1728, 1920, 2560, 3440, 3840,
  ];
  const tested = readFileSync("tests/owner_browser.py", "utf8");
  const widthsInBrowser = JSON.parse(
    tested.match(/for w in (\[320,360,375,.*?\]):/)[1],
  );
  assert.deepEqual(widthsInBrowser, widths);
  for (const w of widths)
    assert.equal(
      rows.filter((x) => x[1] === "5" && x[0].endsWith("." + w)).length,
      1,
    );
  const evidence = readFileSync("EVIDENCE.md", "utf8");
  for (const [id, section, status, description] of rows) {
    if (status === "AWAITING") {
      assert.ok(
        evidence.includes(id),
        "Missing implementation evidence for " + id,
      );
    }
    if (["VERIFIED", "DEFERRED", "NOT APPLICABLE"].includes(status)) {
      assert.ok(
        evidence.includes(id + " · " + status + " · "),
        "Missing release evidence or exception for " + id,
      );
    }
    assert.ok(section && description && states.includes(status), id);
  }
  assert.ok(
    !/\S+@\S+\.\w+/.test(text),
    "Keep all account addresses out of the public register",
  );
  for (const v of ["4.5", "4.6", "4.7", "4.8", "4.9", "Common", "All"]) {
    const selections = rows.filter(
      (x) =>
        v === "All" ||
        (v === "Common" && !x[1].startsWith("4.")) ||
        x[1].startsWith(v),
    );
    const counts = states.map(
      (k) => selections.filter((x) => x[2] === k).length,
    );
    assert.deepEqual(
      cells
        .find((c) => c[0] === v && c.length === states.length + 2)
        .slice(1)
        .map(Number),
      [...counts, selections.length],
    );
  }
});
test("register evidence paths resolve, including dedicated staged security, recovery and workflow checks", () => {
  const families = cells.slice(
    2,
    cells.findIndex((c) => c[0] === "Scope"),
  );
  for (const [section, source, tests, dependency] of families) {
    assert.ok(dependency && tests && source, section);
    for (const name of source.split(", "))
      assert.ok(existsSync("src/" + name), name);
    for (const name of tests.split(", "))
      if (/\.(mjs|py)$/.test(name))
        assert.ok(existsSync("tests/" + name), name);
  }
  for (const file of ["support.sql", "recovery.test.mjs", "workflows.test.mjs"])
    assert.ok(text.includes(file), file);
});
