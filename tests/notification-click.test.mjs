import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

function worker() {
  const handlers = new Map(), opened = [];
  runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    self: {
      location: { origin: "https://preview.example.test" },
      addEventListener: (type, handler) => handlers.set(type, handler),
      clients: { openWindow: async (url) => opened.push(url) },
    },
  });
  return { handlers, opened };
}

test("reminder click opens only the fixed same-origin Insights route, not supplied data", async () => {
  const { handlers, opened } = worker();
  let closed = false, completion;
  assert.equal(typeof handlers.get("notificationclick"), "function");
  handlers.get("notificationclick")({
    notification: {
      tag: "veylo-due",
      data: { url: "https://outside.example.test/", account: "someone-else" },
      close: () => { closed = true; },
    },
    waitUntil: (promise) => { completion = promise; },
  });
  assert.ok(closed);
  assert.ok(completion);
  await completion;
  assert.deepEqual(opened, ["/?view=insights"]);
});

test("unrelated service-worker notices cannot trigger reminder navigation", () => {
  const { handlers, opened } = worker();
  handlers.get("notificationclick")({
    notification: { tag: "unrelated", close: () => assert.fail("unrelated notification closed") },
    waitUntil: () => assert.fail("unrelated notification handled"),
  });
  assert.deepEqual(opened, []);
});
