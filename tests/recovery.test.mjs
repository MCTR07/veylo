import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

test("recover primary, secondary and private file data and detect count and ownership mismatches", () => {
  const results = execFileSync(
    process.execPath,
    ["scripts/recovery.mjs", "self-test"],
    { encoding: "utf8" },
  );
  assert.match(results, /ownershipAndContentsMatch: true/);
  assert.match(results, /Rejected owner and count mismatches/);
});
