import test from "node:test";
import assert from "node:assert/strict";
import {
  breakSeconds,
  recoverBreakClock,
  toggleBreakClock,
  settleBreakClock,
} from "../src/breakClock.ts";
const now = Date.UTC(2026, 11, 27, 10);
const fresh = { limit: 300, elapsed: 0, started: 0 };
test("break countdown continues across navigation, throttling, pause and reload", () => {
  const running = toggleBreakClock(fresh, now);
  const reopened = recoverBreakClock(JSON.stringify(running), now + 35250);
  assert.equal(reopened.started, now);
  assert.equal(breakSeconds(reopened, now + 35250), 265);
  const paused = toggleBreakClock(reopened, now + 35250);
  assert.deepEqual(paused, { limit: 300, elapsed: 35250, started: 0 });
  assert.equal(breakSeconds(paused, now + 100000), 265);
  assert.deepEqual(recoverBreakClock(JSON.stringify(paused), now + 100000), paused);
  const resumed = toggleBreakClock(paused, now + 100000);
  assert.equal(breakSeconds(resumed, now + 101000), 264);
  const done = settleBreakClock(resumed, now + 500000);
  assert.deepEqual(done, { limit: 300, elapsed: 300000, started: 0 });
  assert.equal(breakSeconds(done, now + 500000), 0);
  assert.deepEqual(toggleBreakClock(done, now + 600000), done);
});
test("stopwatch preserves accrued milliseconds across pauses, with malformed storage rejected", () => {
  const start = toggleBreakClock({ limit: 0, elapsed: 0, started: 0 }, now);
  const paused = toggleBreakClock(start, now + 1530);
  const resume = toggleBreakClock(paused, now + 10000);
  assert.equal(breakSeconds(resume, now + 10500), 2);
  assert.deepEqual(recoverBreakClock(JSON.stringify(resume), now + 10500), resume);
  assert.equal(breakSeconds(resume, now), 1);
  const safe = { limit: 0, elapsed: 0, started: 0 };
  for (const raw of ["null", "{broken", '{"limit":400,"elapsed":0,"started":0}', '{"limit":300,"elapsed":-1,"started":0}', '{"limit":300,"elapsed":301000,"started":0}', '{"limit":0,"elapsed":0,"started":-1}'])
    assert.deepEqual(recoverBreakClock(raw, now), safe);
});
