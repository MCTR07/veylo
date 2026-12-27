import test from "node:test";
import assert from "node:assert/strict";
import {
  recoverFocusTimer,
  remainingFocusSeconds,
  hasFocusSession,
  focusTaskLocked,
} from "../src/focusClock.ts";

const now = Date.UTC(2026, 11, 27, 10);
const value = { duration: 1, focus: 8, left: 60, stop: now + 25000 };

test("clock-based recovery ignores a stale displayed countdown after tab suspension", () => {
  assert.equal(remainingFocusSeconds(value.stop, value.duration, now), 25);
  assert.deepEqual(recoverFocusTimer(JSON.stringify(value), now), {
    ...value,
    left: 25,
  });
  assert.equal(remainingFocusSeconds(value.stop, value.duration, now + 30000), 0);
  assert.equal(remainingFocusSeconds(now + 80000, 1, now), 60);
  assert.equal(recoverFocusTimer(JSON.stringify(value), now + 30000).stop, value.stop);
  assert.equal(recoverFocusTimer(JSON.stringify(value), now + 30000).left, 0);
});

test("invalid timer data cannot create a phantom focus session", () => {
  const safe = { duration: 25, focus: 0, left: 1500, stop: 0 };
  for (const raw of [
    "{broken",
    "null",
    JSON.stringify({ ...value, duration: 0 }),
    JSON.stringify({ ...value, duration: 241 }),
    JSON.stringify({ ...value, focus: -1 }),
    JSON.stringify({ ...value, left: -1 }),
    JSON.stringify({ ...value, left: 1.5 }),
    JSON.stringify({ ...value, stop: "123" }),
    JSON.stringify({ ...value, stop: now + 600000 }),
  ]) assert.deepEqual(recoverFocusTimer(raw, now), safe);
  const paused = { ...value, left: 25, stop: 0 };
  assert.deepEqual(recoverFocusTimer(JSON.stringify(paused), now), paused);
});

test("a completed timer receipt is idempotent and task selection cannot change mid-session", () => {
  const snapshot = { duration: 1, focus: 8, stop: value.stop };
  const already = [{ at: snapshot.stop, minutes: 1, task: 8 }];
  assert.equal(hasFocusSession(already, snapshot), true);
  assert.equal(hasFocusSession(already, { ...snapshot, stop: snapshot.stop + 1 }), false);
  assert.equal(hasFocusSession(already, { ...snapshot, focus: 9 }), false);
  assert.equal(focusTaskLocked(value), true);
  assert.equal(focusTaskLocked({ ...value, stop: 0, left: 25 }), true);
  assert.equal(focusTaskLocked({ ...value, stop: 0, left: 60 }), false);
  assert.equal(focusTaskLocked({ ...value, stop: 0, left: 0 }), false);
});
